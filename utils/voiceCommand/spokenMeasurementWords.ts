import type { VoiceMeasurementPart } from '@/utils/voiceCommand/types';

export const PART_WORDS: Record<VoiceMeasurementPart, string> = {
  chest:
    'chest* pec pecs pectoral* bust* brust* poitrine* torse* pector* pecho* torax* petto torace borst* klatk* klatce piers* peito* peitoral* груд* gogus* göğüs*',
  waist:
    'waist* belly bellies stomach* tummy gut abdom* midsection taille* bauch* ventre ceintur* cintura* barriga* vientre panza abdomen abdome* vita pancia addome* girovita buik* middel talia* tali* talii brzuch* pas* талия тали* живот* пояс* bel beli belim belimi belin karin* karın* karn*',
  hips: 'hip hips butt butts buttocks booty glute* hufte* gesaß* gesas* hintern* hanche* fesse* fessier* bassin* cadera* gluteo* nalga* trasero* fianc* anca anche sedere* heup* heupen billen biodr* pośladk* quadril* quadri* bumbum nadega* bunda* таз* ягодиц* бедер kalça* kalca* popo',
  arms: 'arm arms bicep* tricep* biceps arme armen oberarm* bizeps* bizep* bras brazo* braccio braccia bicipit* bovenarm* ramie* ramion* braço* braco* бицепс* рук* biseps* pazu* kol kolum kolun kolu kollar kollarim',
  thighs:
    'thigh* leg legs quad* quads oberschenkel* schenkel* bein beine cuisse* jambe* muslo* pierna* coscia cosce gamba gambe dij* dijen bovenbeen* benen ud uda udo udzie udach noga nogi nodze nogę nogach coxa* perna* бедр* нога ноги ногу ноге ногах uyluk* bacak*',
  calves:
    'calf calve* calves wade* waden mollet* pantorrilla* gemelo* polpacc* kuit* kuiten łydk* panturrilh* икр* голен* baldır* baldir*',
  neck: 'neck* hals* cou nuque cuello* collo nek szyj* szyi szyje pescoço* pescoco* шея шеи шею шее шеей boyun*',
  shoulders: 'shoulder* schulter* epaule* hombro* spall* schouder* bark* barki ombro* плеч* omuz*',
};
