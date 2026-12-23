import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { action } from 'storybook/actions';

import { resetAnalyticsConsent } from '@/.rnstorybook/fixtures/website/analytics';
import { WebsiteStoryScope } from '@/.rnstorybook/fixtures/website/WebsiteStoryScope';
import { AiGatewayLinks } from '@/components/website/AiGatewayLinks';
import { CompetitorPage } from '@/components/website/alternatives/CompetitorPage';
import { AnalyticsConsent } from '@/components/website/AnalyticsConsent.web';
import { EnglishOnlyNotice } from '@/components/website/EnglishOnlyNotice';
import { SiteBackground } from '@/components/website/SiteBackground';
import { StoreButtons } from '@/components/website/StoreButtons.web';
import { WebsiteLoggy } from '@/components/website/WebsiteLoggy';
import type { WebsiteLoggyPose } from '@/components/website/websiteLoggyAssets';
import websiteLoggyPoses from '@/components/website/websiteLoggyPoses.json';
import { WebsitePreferences } from '@/components/website/WebsitePreferences';
import { WebsiteProviders } from '@/components/website/WebsiteProviders';
import { WebsiteShell } from '@/components/website/WebsiteShell';
import {
  DownloadModal,
  Footer,
  Header,
  MobileMenu,
  WebsiteWrapper,
} from '@/components/website/WebsiteWrapper.web';

const meta = {
  title: 'Website/Public site',
  decorators: [
    (Story) => (
      <WebsiteStoryScope>
        <Story />
      </WebsiteStoryScope>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const AiGatewayLinksExample: Story = {
  name: 'AI gateway links',
  render: (_args) => <AiGatewayLinks />,
};

export const CompetitorPageStrong: Story = {
  name: 'Competitor page / Strong',
  render: (_args) => <CompetitorPage id="strong" />,
};
export const CompetitorPageHevy: Story = {
  name: 'Competitor page / Hevy',
  render: (_args) => <CompetitorPage id="hevy" />,
};
export const CompetitorPageMyFitnessPal: Story = {
  name: 'Competitor page / MyFitnessPal',
  render: (_args) => <CompetitorPage id="myFitnessPal" />,
};

function ConsentExample() {
  return (
    <div className="space-y-4 p-4" style={{ minHeight: 420 }}>
      <p>Consent is only stored in this preview. No analytics will be loaded.</p>
      <button
        type="button"
        className="site-key rounded-control border px-4 py-2"
        onClick={resetAnalyticsConsent}
      >
        Reset consent
      </button>
      <AnalyticsConsent />
    </div>
  );
}

export const AnalyticsConsentBanner: Story = {
  name: 'Analytics consent / resettable banner',
  render: (_args) => <ConsentExample />,
};

function NoticeExample() {
  const [visible, setVisible] = useState(true);
  return (
    <div className="p-4" style={{ minHeight: 260 }}>
      <button
        type="button"
        className="site-key rounded-control border px-4 py-2"
        onClick={() => setVisible(true)}
      >
        Show English-only notice
      </button>
      {visible ? (
        <EnglishOnlyNotice
          onDismiss={() => {
            action('Dismiss English-only notice')();
            setVisible(false);
          }}
        />
      ) : null}
    </div>
  );
}

export const EnglishOnlyNoticeExample: Story = {
  name: 'English-only notice',
  render: (_args) => <NoticeExample />,
};

export const SiteBackgroundExample: Story = {
  name: 'Website background pattern',
  render: (_args) => (
    <div
      className="relative overflow-hidden rounded-card border border-border-light bg-bg-primary"
      style={{ height: 360 }}
    >
      <div className="absolute inset-0">
        <SiteBackground />
      </div>
      <p className="relative p-4 font-bold text-text-primary">
        Background preview (use the Background control).
      </p>
    </div>
  ),
};

export const StoreButtonsExample: Story = {
  name: 'Store buttons and QR popover',
  render: (_args) => <StoreButtons />,
};

type WebsiteLoggyArgs = { pose: WebsiteLoggyPose; size: keyof typeof WEBSITE_LOGGY_SIZES };

const WEBSITE_LOGGY_SIZES = {
  small: 'h-24 w-auto',
  medium: 'h-48 w-auto',
  large: 'h-72 w-auto',
};

export const WebsiteLoggyExample: StoryObj<WebsiteLoggyArgs> = {
  name: 'Loggy',
  args: { pose: 'wave', size: 'medium' },
  argTypes: {
    pose: { control: 'select', options: Object.keys(websiteLoggyPoses) },
    size: { control: 'select', options: Object.keys(WEBSITE_LOGGY_SIZES) },
  },
  render: ({ pose, size }) => <WebsiteLoggy pose={pose} className={WEBSITE_LOGGY_SIZES[size]} />,
};

export const WebsitePreferencesExample: Story = {
  name: 'Website preferences',
  render: (_args) => (
    <div className="flex justify-end p-4" style={{ minHeight: 450 }}>
      <WebsitePreferences />
    </div>
  ),
};

export const DownloadModalDefault: Story = {
  name: 'Download modal / default',
  render: (_args) => <DownloadModal>Download Musclog</DownloadModal>,
};
export const DownloadModalOutline: Story = {
  name: 'Download modal / outline',
  render: (_args) => <DownloadModal variant="outline">Download Musclog</DownloadModal>,
};
export const DownloadModalWhite: Story = {
  name: 'Download modal / white',
  render: (_args) => <DownloadModal variant="white">Download Musclog</DownloadModal>,
};

export const MobileMenuExample: Story = {
  name: 'Mobile menu (phone viewport)',
  render: (_args) => (
    <div className="p-4" style={{ minHeight: 300 }}>
      <p className="mb-4 hidden lg:block">
        Select a phone or tablet size in the Device control to see the real mobile menu.
      </p>
      <div className="flex justify-end">
        <MobileMenu />
      </div>
    </div>
  ),
};

export const HeaderExample: Story = {
  name: 'Header (desktop and mobile)',
  render: (_args) => (
    <div style={{ minHeight: 200 }}>
      <Header />
      <p className="px-4 pt-24 text-text-secondary">Page content below the fixed website header.</p>
    </div>
  ),
};

export const FooterExample: Story = {
  name: 'Footer',
  render: (_args) => <Footer />,
};

function SampleBody() {
  return (
    <main className="container mx-auto px-4 pb-20 pt-28">
      <h1 className="mb-3 text-4xl font-bold text-text-primary">Train and track with confidence</h1>
      <p className="mb-6 text-base leading-relaxed text-text-secondary">
        An independent preview of the public website shell, with sample page content.
      </p>
      <StoreButtons />
    </main>
  );
}

export const WebsiteWrapperExample: Story = {
  name: 'Website wrapper / full page',
  render: (_args) => (
    <WebsiteWrapper>
      <SampleBody />
    </WebsiteWrapper>
  ),
};

export const WebsiteProvidersExample: Story = {
  name: 'Website providers / consent within page',
  render: (_args) => (
    <WebsiteProviders>
      <SampleBody />
    </WebsiteProviders>
  ),
};
export const WebsiteShellExample: Story = {
  name: 'Website shell / full page and consent',
  render: (_args) => (
    <WebsiteShell>
      <SampleBody />
    </WebsiteShell>
  ),
};
