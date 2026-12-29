import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const LIBRARY = 'node_modules/platework/src';
const CUE_HOOK = `${LIBRARY}/hooks/useScrollFade.tsx`;

function sourceFiles(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    if (name === '__tests__' || name === 'node_modules') {
      return [];
    }

    const relative = join(dir, name);

    if (statSync(join(root, relative)).isDirectory()) {
      return sourceFiles(relative);
    }

    return name.endsWith('.tsx') ? [relative] : [];
  });
}

describe('the "more below" scroll cue', () => {
  it.each([
    'AddFoodItemToMealModal',
    'AddUserMetricEntryModal',
    'CreateCustomFoodModal',
    'CreateEditPlanModal',
    'CreateExerciseModal',
    'CreateWorkoutModal',
    'EditFoodModal',
    'GenericEditModal',
    'GoalWizardModal',
    'NutritionGoalsModal',
    'WorkoutSessionOverviewModal',
  ])('%s lets the full-screen modal measure its scrolling form and fixed footer', (name) => {
    const form = read(`components/modals/${name}.tsx`);
    expect(form).not.toContain('scrollable={false}');
    expect(form).not.toContain('<KeyboardAwareScrollView');
  });

  it('shows a subtle scroll cue on both ReplaceExerciseModal steps', () => {
    const modal = read('components/modals/ReplaceExerciseModal.tsx');

    expect(modal).toContain("useScrollFade(undefined, 'subtle')");
    expect(modal.match(/<ScrollableStep/g)).toHaveLength(2);
    expect(modal).toMatch(
      /<KeyboardAwareScrollView[\s\S]*\{\.\.\.scrollHandlers\}[\s\S]*<\/KeyboardAwareScrollView>\s*\{FadeIndicator\}/
    );
  });

  it('fades into the surface it sits on, never a fixed dark scrim', () => {
    const hook = read(CUE_HOOK);

    expect(hook).toMatch(/useSurfaceColor\(\)/);
    expect(hook).toMatch(/<SurfaceFade\s+color=\{surface\}\s+stops=\{CUE_FADE_STOPS\}/);
    expect(hook).toMatch(
      /CUE_FADE_STOPS[^=]*= \[\s*\{ at: 0, opacity: 0 \},\s*\{ at: 1, opacity: 1 \},\s*\]/
    );
    expect(hook).not.toContain('transparent');
    expect(hook).not.toMatch(/backdrop90/);
    expect(hook).toMatch(/return \{ scrollProps, FadeIndicator, scrollRef \}/);
  });

  it('shows on the What’s new tour, whose upgrade intro runs past one screen', () => {
    const modal = read('components/whatsNew/WhatsNewModal.tsx');

    expect(modal).toMatch(/useScrollFade\(\)/);
    expect(modal).toMatch(/<ScrollView\s+\{\.\.\.scrollProps\}/);
    expect(modal).toMatch(/\{FadeIndicator\}/);
  });

  it('shows on the onboarding landing, whose last setup button falls below a short screen', () => {
    const landing = read('app/app/onboarding/landing.tsx');

    expect(landing).toMatch(/useScrollFade\(\)/);
    expect(landing).toMatch(/<ScrollView\s+\{\.\.\.scrollProps\}/);
    expect(landing).toMatch(/<\/ScrollView>\s+\{FadeIndicator\}/);
  });

  it('is on by default in every FullScreenModal that owns its scroller, above the footer', () => {
    const modal = read('components/modals/FullScreenModal.tsx').replace(/\s+/g, ' ');

    expect(modal).toContain("scrollCue?: ScrollCueVariant | 'none'");
    expect(modal).toContain("scrollCue = 'subtle'");
    expect(modal).toContain("scrollCue === 'full' ? 'full' : 'subtle'");
    expect(modal).toContain("const showsScrollCue = scrollable && scrollCue !== 'none'");
    expect(modal).toContain('...(showsScrollCue ? scrollHandlers : {}),');
    expect(modal).toContain('renderScroller({ ...scrollerProps, ref: bodyRef })');
    expect(modal).toContain('ref={bodyRef} {...scrollerProps}');
    expect(modal).toContain('topAccessory={showsScrollCue ? FadeIndicator : null}');
    expect(modal).toContain('topAccessoryOverlap={BOTTOM_BUTTON_TOP_FADE}');
    expect(modal).toContain('topAccessoryHeight={showsScrollCue ? SCROLL_CUE_MAX_HEIGHT : 0}');
    expect(modal).toContain('const bodyRef = scrollViewRef ?? ownScrollRef');
    expect(read('components/modals/PremiumModal.tsx')).toContain(
      "scrollCue={isPaywall ? 'full' : 'subtle'}"
    );
  });

  it('has a subtle variant, a shorter fade and a smaller chevron', () => {
    const hook = read(CUE_HOOK).replace(/\s+/g, ' ');

    expect(hook).toContain("export type ScrollCueVariant = 'full' | 'subtle'");
    expect(hook).toContain("variant: ScrollCueVariant = 'full'");
    expect(hook).toContain('full: { fade: 80, disc: 44, icon: 22, bottom: 12, opacity: 0.6 }');
    const subtle = hook.match(
      /subtle: \{ fade: (\d+), disc: (\d+), icon: (\d+), bottom: (\d+), opacity: ([\d.]+) \}/
    );
    expect(subtle).not.toBeNull();
    const [fade, disc, icon, bottom, opacity] = subtle!.slice(1).map(Number);
    expect(fade).toBeLessThan(80);
    expect(disc).toBeLessThan(44);
    expect(icon).toBeLessThan(22);
    expect(bottom).toBeLessThan(12);
    expect(opacity).toBeLessThanOrEqual(0.6);
    expect(hook).toContain('const slop = (44 - look.disc) / 2');
    expect(hook).toContain('bottom: Math.min(slop, look.bottom)');
  });

  it.each([`${LIBRARY}/components/ScrollCueKey.tsx`, 'components/theme/flat/FlatScrollCueKey.tsx'])(
    'names the chevron for assistive technology in %s',
    (path) => {
      expect(read(path)).toContain('accessibilityLabel={labels.scrollDown}');
      expect(read('components/theme/themeConfig.ts')).toContain('common.a11y.scrollDown');
    }
  );

  it('ends above a floating footer where its gradient starts, not at its full height', () => {
    const {
      BOTTOM_BUTTON_TOP_FADE,
      scrollCueBottom,
    } = require('@/components/modals/footerClearance');

    expect(scrollCueBottom(0)).toBe(0);
    expect(scrollCueBottom(Number.NaN)).toBe(0);
    expect(scrollCueBottom(150)).toBe(150 - BOTTOM_BUTTON_TOP_FADE);
    expect(scrollCueBottom(10)).toBe(0);
    expect(BOTTOM_BUTTON_TOP_FADE).toBe(24);
    expect(read('components/BottomButtonWrapper.tsx')).toContain('className="px-6 pb-6 pt-6"');
    expect(read('components/modals/FullScreenModal.tsx')).toContain(
      'topAccessoryOverlap={BOTTOM_BUTTON_TOP_FADE}'
    );
    expect(read('app/app/onboarding/musclog-api.tsx')).toContain(
      'topAccessoryOverlap={BOTTOM_BUTTON_TOP_FADE}'
    );
  });

  it('fills the footer behind its see-through top while the cue shows, so the fades meet without a seam', () => {
    const modal = read('components/modals/FullScreenModal.tsx').replace(/\s+/g, ' ');
    const fill = modal.indexOf('{showsScrollCue && FadeIndicator && footer ? (');

    expect(fill).toBeGreaterThan(-1);
    expect(fill).toBeLessThan(modal.indexOf('<BottomButtonWrapper'));
    expect(modal).toMatch(
      /FadeIndicator && footer \? \([^<]*<ScrollCueFadeIn[^>]*pointerEvents="none"[^>]*bottom: 0, height: scrollCueBottom\(footerHeight\), backgroundColor: theme\.colors\.background\.primary/
    );
  });

  it('never fades with a Reanimated layout animation, which drew the cue over the footer button on Android', () => {
    const cueFiles = [
      CUE_HOOK,
      'components/BottomButtonWrapper.tsx',
      ...[...sourceFiles('components'), ...sourceFiles('app')].filter((file) =>
        /\{FadeIndicator\}|topAccessory=/.test(read(file))
      ),
    ];

    const offenders = cueFiles.filter((file) => /\b(entering|exiting|layout)=\{/.test(read(file)));

    expect(cueFiles).toContain('components/modals/FullScreenModal.tsx');
    expect(offenders).toEqual([]);
    expect(read(CUE_HOOK)).toMatch(/useAnimatedStyle\(\(\) => \(\{ opacity:/);
  });

  it('keeps the footer accessory inside its parent bounds on Android', () => {
    const wrapper = read('components/BottomButtonWrapper.tsx');
    expect(wrapper).toContain('height: Math.max(0, topAccessoryHeight - topAccessoryOverlap)');
    expect(wrapper).toContain('top: 0');
    expect(wrapper).not.toContain('top: topAccessoryOverlap - topAccessoryHeight');
  });

  it('measures only the footer body in onLayout, excluding the top accessory spacer', () => {
    const wrapper = read('components/BottomButtonWrapper.tsx');
    const spacerIndex = wrapper.indexOf(
      'height: Math.max(0, topAccessoryHeight - topAccessoryOverlap)'
    );
    const onLayoutIndex = wrapper.indexOf('onLayout=');

    expect(spacerIndex).toBeGreaterThan(-1);
    expect(onLayoutIndex).toBeGreaterThan(spacerIndex);
  });
});
