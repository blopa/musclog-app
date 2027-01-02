import { useTranslation } from 'react-i18next';

import { BODY_TEXT, ink } from '@/components/website/websiteColors';

import { FIND_YOUR_WAY, GUIDE_PICTURES, GUIDE_TASK_GROUPS } from './findYourWay';
import { GuidePageFrame, GuidePathLine, GuidePictureFigure } from './GuideParts';

const PICTURES_ID = 'screens';

export function FindYourWayPage() {
  const { t } = useTranslation();
  const pathOf = (path: readonly string[]) => path.map((step) => t(step));

  return (
    <GuidePageFrame
      slug={FIND_YOUR_WAY.slug}
      title={t(FIND_YOUR_WAY.titleKey)}
      intro={t(FIND_YOUR_WAY.introKey)}
      contents={[
        { id: PICTURES_ID, title: t('websiteGuide.way.picturesTitle') },
        ...GUIDE_TASK_GROUPS.map(({ id, titleKey }) => ({ id, title: t(titleKey) })),
      ]}
    >
      <section
        id={PICTURES_ID}
        className="site-section scroll-mt-24 border-t py-12"
        style={{ borderColor: ink(0.08) }}
      >
        <h2 className="mb-8 text-3xl font-bold tracking-tight text-text-primary">
          {t('websiteGuide.way.picturesTitle')}
        </h2>
        <div className="space-y-14">
          {GUIDE_PICTURES.map((picture) => (
            <GuidePictureFigure key={picture.file} picture={picture} />
          ))}
        </div>
      </section>

      {GUIDE_TASK_GROUPS.map(({ id, titleKey, tasks }) => (
        <section
          key={id}
          id={id}
          className="site-section scroll-mt-24 border-t py-12"
          style={{ borderColor: ink(0.08) }}
        >
          <h2 className="mb-4 text-3xl font-bold tracking-tight text-text-primary">
            {t(titleKey)}
          </h2>
          <div className="-mx-4 border-b" style={{ borderColor: ink(0.08) }}>
            {tasks.map((task) => (
              <div
                key={task.id}
                id={task.id}
                className="scroll-mt-28 border-t px-4 py-5 target:bg-accent-primary/10"
                style={{ borderColor: ink(0.08) }}
              >
                <h3 className="mb-2 text-lg font-bold text-text-primary">{t(task.titleKey)}</h3>
                <GuidePathLine steps={pathOf(task.path)} />
                <p
                  className="mt-2 max-w-2xl text-base leading-relaxed"
                  style={{ color: BODY_TEXT }}
                >
                  {t(task.descriptionKey)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ))}
    </GuidePageFrame>
  );
}
