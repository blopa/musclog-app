import { WorkoutTemplateRepository } from '@/database/repositories/WorkoutTemplateRepository';
import type { ComebackNutritionResult } from '@/database/services/ComebackNutritionService';
import { ComebackNutritionService } from '@/database/services/ComebackNutritionService';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { localDayStartMs } from '@/utils/calendarDate';
import { comebackPhase } from '@/utils/comeback/comebackProgram';
import type { ComebackAnswers, ComebackState, ComebackTrack } from '@/utils/comeback/comebackState';
import { beginMaintenance, pauseComeback, resumeComeback } from '@/utils/comeback/comebackSupport';
import {
  answersUpdatedState,
  deficitDecidedState,
  dismissedState,
  endedState,
  minimumDayLoggedState,
  minimumDayUndoneState,
  restartedState,
} from '@/utils/comeback/comebackTransitions';
import { inBackground } from '@/utils/inBackground';

export class ComebackService {
  static async hasWorkouts(): Promise<boolean> {
    return (await WorkoutTemplateRepository.getActive().fetchCount()) > 0;
  }

  static logMinimumDay(day: number = localDayStartMs(new Date())): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) => minimumDayLoggedState(current, day));
  }

  static undoMinimumDay(day: number = localDayStartMs(new Date())): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) => minimumDayUndoneState(current, day));
  }

  static dismissOffer(lastActivityAt: number): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) =>
      dismissedState(current, Date.now(), lastActivityAt)
    );
  }

  static restartWeekOne(): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) =>
      restartedState(current, localDayStartMs(new Date()))
    );
  }

  static async pause(): Promise<ComebackState> {
    await ComebackProgressService.reconcile();
    const result = await SettingsService.updateComebackState((state) =>
      comebackPhase(state, Date.now()) === 'ramp' ? pauseComeback(state, Date.now()) : state
    );
    inBackground(refreshAllNotifications(), 'ComebackService.pause');
    return result;
  }

  static async resume(): Promise<ComebackState> {
    const result = await SettingsService.updateComebackState((state) =>
      resumeComeback(state, Date.now())
    );
    inBackground(refreshAllNotifications(), 'ComebackService.resume');
    return result;
  }

  static finish(): Promise<ComebackState> {
    return SettingsService.updateComebackState((state) =>
      comebackPhase(state, Date.now()) === 'graduated' ? beginMaintenance(state, Date.now()) : state
    );
  }

  static dismissMaintenance(): Promise<ComebackState> {
    return SettingsService.updateComebackState((state) =>
      state.support
        ? { ...state, support: { ...state.support, maintenanceDismissed: true } }
        : state
    );
  }

  static end(): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) => endedState(current, Date.now()));
  }

  static updateAnswers(patch: {
    track?: ComebackTrack;
    answers: ComebackAnswers;
  }): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) => answersUpdatedState(current, patch));
  }

  static async acceptDeficit(): Promise<ComebackNutritionResult> {
    const state = await SettingsService.getComebackState();
    const result = await ComebackNutritionService.apply(state.answers, { applyDeficit: true });
    if (result.status === 'applied' || result.status === 'changedSince') {
      await SettingsService.updateComebackState((current) =>
        deficitDecidedState(current, result.status === 'applied' ? 'accepted' : 'declined')
      );
    }

    return result;
  }

  static declineDeficit(): Promise<ComebackState> {
    return SettingsService.updateComebackState((current) =>
      deficitDecidedState(current, 'declined')
    );
  }
}
