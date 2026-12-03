import { Link } from "react-router-dom";
import { useCopy } from "@/i18n/useCopy";
import AdminSupport from "./AdminSupport";
import AdminAudit from "./AdminAudit";

import AdminHome from './AdminHome';
import AdminNews from './AdminNews';
import AdminOpportunities from './AdminOpportunities';
import AdminPublications from './AdminPublications';
import AdminSettings from './AdminSettings';
import AdminHeroSlides from './AdminHeroSlides';
import EnhancedAnalyticsDashboard from './EnhancedAnalyticsDashboard';
import AdminStories from './AdminStories';
import AdminTestimonials from './AdminTestimonials';
import AdminNewsletter from './AdminNewsletter';
import AdminFormSubmissions from './AdminFormSubmissions';
import AdminParalegals from './AdminParalegals';
import AdminSaraAnalytics from './AdminSaraAnalytics';
import AdminTeam from './AdminTeam';
import AdminAccess from './AdminAccess';
import AdminPlatform from './AdminPlatform';
import { useNavigate, useSearchParams } from 'react-router-dom';

const TAB_META: Record<string, { label: string; group: string }> = {
  access: { label: 'People & access', group: 'People & access' },
  support: { label: 'Team support', group: 'Operations' },
  audit: { label: 'Decision history', group: 'Safeguarding & governance' },
  website: { label: 'Website overview', group: 'Haki Yangu AI & analytics' },
  settings: { label: 'Site settings', group: 'System & account' },
  news: { label: 'News', group: 'Website & publishing' },
  stories: { label: 'Success stories', group: 'Website & publishing' },
  testimonials: { label: 'Testimonials', group: 'Website & publishing' },
  publications: { label: 'Publications', group: 'Website & publishing' },
  opportunities: { label: 'Opportunities', group: 'Website & publishing' },
  newsletter: { label: 'Newsletter', group: 'Website & publishing' },
  submissions: { label: 'Submissions', group: 'Website & publishing' },
  paralegals: { label: 'Paralegals', group: 'People & access' },
  team: { label: 'Team', group: 'People & access' },
  analytics: { label: 'Website analytics', group: 'Haki Yangu AI & analytics' },
  'sara-analytics': { label: 'Haki Yangu AI statistics', group: 'Haki Yangu AI & analytics' },
  'hero-slides': { label: 'Hero slides', group: 'Website & publishing' },
};

const AdminDashboard = () => {
  const c = useCopy();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'platform' ? 'home' : searchParams.get('tab') ?? 'home';
  const setActiveTab = (next: string) => setSearchParams((current) => {
    const updated = new URLSearchParams(current);
    updated.set('tab', next);
    return updated;
  });
  const navigate = useNavigate();


  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return <AdminPlatform openTab={setActiveTab} navigate={navigate} />;
      case 'website':
        return <AdminHome />;
      case 'support':
        return <AdminSupport />;
      case 'audit':
        return <AdminAudit />;
      case 'access':
        return <AdminAccess />;
      case 'platform':
        return <AdminPlatform openTab={setActiveTab} navigate={navigate} />;
      case 'hero-slides':
        return <AdminHeroSlides />;
      case 'news':
        return <AdminNews />;
      case 'stories':
        return <AdminStories />;
      case 'testimonials':
        return <AdminTestimonials />;
      case 'publications':
        return <AdminPublications />;
      case 'opportunities':
        return <AdminOpportunities />;
      case 'newsletter':
        return <AdminNewsletter />;
      case 'submissions':
        return <AdminFormSubmissions />;
      case 'paralegals':
        return <AdminParalegals />;
      case 'team':
        return <AdminTeam />;
      case 'analytics':
        return <EnhancedAnalyticsDashboard />;
      case 'sara-analytics':
        return <AdminSaraAnalytics />;
      case 'settings':
        return <AdminSettings />;
      default:
        return <AdminPlatform openTab={setActiveTab} navigate={navigate} />;
    }
  };

  const meta = TAB_META[activeTab];
  const cmsTabs = [
    ['website', 'Overview'],
    ['hero-slides', 'Hero slides'],
    ['news', 'News'],
    ['stories', 'Stories'],
    ['testimonials', 'Testimonials'],
    ['publications', 'Publications'],
    ['opportunities', 'Opportunities'],
    ['newsletter', 'Newsletter'],
    ['submissions', 'Submissions'],
    ['paralegals', 'Paralegals'],
    ['team', 'Team'],
  ] as const;
  const isCmsTab = cmsTabs.some(([tabKey]) => tabKey === activeTab);
  const isAnalyticsTab = activeTab === 'analytics' || activeTab === 'sara-analytics';

  return (
    <div className="workspace-admin-content work-page">
      {activeTab !== 'home' && (
        <nav className="work-admin-context" aria-label={c("Administration")}>
          <Link to="/admin">{c("Today")}</Link>
          {meta && (
            <>
              <span aria-hidden="true">/</span>
              <span>{c(meta.group)}</span>
            </>
          )}
          <span aria-hidden="true">/</span>
          <span className="font-medium text-[#352c3f]">{c(meta?.label ?? activeTab)}</span>
        </nav>
      )}
      {isCmsTab && (
        <nav className="work-tabs" aria-label={c("Website & content")}>
          {cmsTabs.map(([tabKey, label]) => (
            <button key={tabKey} type="button" aria-current={activeTab === tabKey ? 'page' : undefined} onClick={() => setActiveTab(tabKey)}>
              {c(label)}
            </button>
          ))}
        </nav>
      )}
      {isAnalyticsTab && (
        <nav className="work-tabs" aria-label={c("Analytics")}>
          {[['analytics', 'Website analytics'], ['sara-analytics', 'Haki Yangu AI statistics']].map(([tabKey, label]) => (
            <button key={tabKey} type="button" aria-current={activeTab === tabKey ? 'page' : undefined} onClick={() => setActiveTab(tabKey)}>
              {c(label)}
            </button>
          ))}
        </nav>
      )}
      <div className={activeTab === 'home' ? '' : 'work-admin-detail'}>{renderContent()}</div>
    </div>
  );
};

export default AdminDashboard;
