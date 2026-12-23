import { useState, useEffect } from 'react';
import { apiFetch } from './api.ts';
import { useAuth } from './context/AuthContext.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { Layout } from './components/Layout.tsx';
import { SharedPropertyGateView } from './views/public/SharedPropertyGateView.tsx';
import { AgentInviteSignupView } from './views/public/AgentInviteSignupView.tsx';
import { LandlordOnboardingGate } from './views/landlord/LandlordOnboardingGate.tsx';
import { TenantOnboardingGate } from './views/tenant/TenantOnboardingGate.tsx';

// Agency Principal Views
import { AgencyDashboard } from './views/agency/AgencyDashboard.tsx';
import { AgencyTeamView } from './views/agency/AgencyTeamView.tsx';
import { AgencyTrustRevenueView } from './views/agency/AgencyTrustRevenueView.tsx';
import { AgencySettingsView } from './views/agency/AgencySettingsView.tsx';

// Agent Views
import { AgentDashboard } from './views/agent/AgentDashboard.tsx';
import { PropertiesView } from './views/agent/PropertiesView.tsx';
import { AgentWorkView } from './views/agent/AgentWorkView.tsx';
import { ViewingCalendarView } from './views/agent/ViewingCalendarView.tsx';
import { LeadsViewingsView } from './views/agent/LeadsViewingsView.tsx';
import { ApplicationsView } from './views/agent/ApplicationsView.tsx';
import { LeasesTrustView } from './views/agent/LeasesTrustView.tsx';
import { FinancialsView } from './views/agent/FinancialsView.tsx';
import { MaintenanceView } from './views/agent/MaintenanceView.tsx';
import { InspectionsView } from './views/agent/InspectionsView.tsx';
import { PeopleDirectoryView } from './views/agent/PeopleDirectoryView.tsx';
import { CommsDocsView } from './views/agent/CommsDocsView.tsx';
import { FormsLibraryView } from './views/agent/FormsLibraryView.tsx';

// Landlord Views
import { LandlordDashboard } from './views/landlord/LandlordDashboard.tsx';
import { LandlordProperties } from './views/landlord/LandlordProperties.tsx';
import { LandlordFinancials } from './views/landlord/LandlordFinancials.tsx';
import { LandlordMaintenance } from './views/landlord/LandlordMaintenance.tsx';
import { LandlordDocsComms } from './views/landlord/LandlordDocsComms.tsx';

// Tenant Views
import { TenantDashboard } from './views/tenant/TenantDashboard.tsx';
import { TenantFinancials } from './views/tenant/TenantFinancials.tsx';
import { TenantMaintenance } from './views/tenant/TenantMaintenance.tsx';
import { TenantLeaseInspect } from './views/tenant/TenantLeaseInspect.tsx';
import { TenantCommsDocs } from './views/tenant/TenantCommsDocs.tsx';

export function App() {
  const { user, loading, establishSession } = useAuth();
  const [activeView, setActiveView] = useState('dashboard');
  const [inviteToken, setInviteToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('invite');
  });
  const [agentInviteToken, setAgentInviteToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('agentInvite');
  });
  const [landlordGateState, setLandlordGateState] = useState<'idle' | 'checking' | 'locked' | 'unlocked'>('idle');
  const [tenantGateState, setTenantGateState] = useState<'idle' | 'checking' | 'locked' | 'unlocked'>('idle');

  useEffect(() => {
    setActiveView('dashboard');
  }, [user?.id]);

  useEffect(() => {
    if (!user || user.role !== 'landlord') {
      setLandlordGateState('idle');
      return;
    }
    let cancelled = false;
    setLandlordGateState('checking');
    apiFetch<{ summary: { dashboardUnlocked: boolean } }>('/api/landlord-onboarding/me')
      .then((res) => {
        if (!cancelled) {
          setLandlordGateState(res.summary.dashboardUnlocked ? 'unlocked' : 'locked');
        }
      })
      .catch(() => {
        if (!cancelled) setLandlordGateState('locked');
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== 'tenant') {
      setTenantGateState('idle');
      return;
    }
    let cancelled = false;
    setTenantGateState('checking');
    apiFetch<{ summary: { dashboardUnlocked: boolean } }>('/api/tenant-onboarding/me')
      .then((res) => {
        if (!cancelled) {
          setTenantGateState(res.summary.dashboardUnlocked ? 'unlocked' : 'locked');
        }
      })
      .catch(() => {
        if (!cancelled) setTenantGateState('locked');
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (agentInviteToken) {
    return (
      <AgentInviteSignupView
        token={agentInviteToken}
        onSignedUp={async (sessionToken) => {
          const url = new URL(window.location.href);
          url.searchParams.delete('agentInvite');
          window.history.replaceState({}, '', url.pathname);
          setAgentInviteToken(null);
          await establishSession(sessionToken);
        }}
        onExitToLogin={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('agentInvite');
          window.history.replaceState({}, '', url.pathname);
          setAgentInviteToken(null);
        }}
      />
    );
  }

  if (inviteToken) {
    return (
      <SharedPropertyGateView
        token={inviteToken}
        onExitToPortal={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('invite');
          window.history.replaceState({}, '', url.pathname);
          setInviteToken(null);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
        Loading PropPulse SA...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  // Mandatory Landlord Forms & Verification Gate before accessing Landlord Dashboard
  if (user.role === 'landlord') {
    if (landlordGateState === 'checking' || landlordGateState === 'idle') {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
          Checking landlord verification forms...
        </div>
      );
    }
    if (landlordGateState === 'locked') {
      return <LandlordOnboardingGate onUnlocked={() => setLandlordGateState('unlocked')} />;
    }
  }

  // Mandatory Tenant Forms & Agent Verification Gate before accessing Tenant Dashboard
  if (user.role === 'tenant') {
    if (tenantGateState === 'checking' || tenantGateState === 'idle') {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm font-medium">
          Checking tenant verification forms...
        </div>
      );
    }
    if (tenantGateState === 'locked') {
      return <TenantOnboardingGate onUnlocked={() => setTenantGateState('unlocked')} />;
    }
  }

  function renderContent() {
    if (user!.role === 'agency') {
      switch (activeView) {
        case 'team':
          return <AgencyTeamView />;
        case 'trust':
          return <AgencyTrustRevenueView />;
        case 'settings':
          return <AgencySettingsView />;
        case 'properties':
          return <PropertiesView />;
        case 'work':
          return <AgentWorkView />;
        case 'financials':
          return <FinancialsView />;
        case 'calendar':
          return <ViewingCalendarView onNavigate={setActiveView} />;
        case 'leads':
          return <LeadsViewingsView onNavigate={setActiveView} />;
        case 'forms':
          return <FormsLibraryView />;
        default:
          return <AgencyDashboard onNavigate={setActiveView} />;
      }
    }

    if (user!.role === 'agent') {
      switch (activeView) {
        case 'properties':
          return <PropertiesView />;
        case 'work':
          return <AgentWorkView />;
        case 'calendar':
          return <ViewingCalendarView onNavigate={setActiveView} />;
        case 'leads':
          return <LeadsViewingsView onNavigate={setActiveView} />;
        case 'applications':
          return <ApplicationsView onNavigate={setActiveView} />;
        case 'leases':
          return <LeasesTrustView />;
        case 'financials':
          return <FinancialsView />;
        case 'maintenance':
          return <MaintenanceView />;
        case 'inspections':
          return <InspectionsView />;
        case 'people':
          return <PeopleDirectoryView />;
        case 'forms':
          return <FormsLibraryView />;
        case 'comms':
          return <CommsDocsView />;
        default:
          return <AgentDashboard onNavigate={setActiveView} />;
      }
    }

    if (user!.role === 'landlord') {
      switch (activeView) {
        case 'properties':
          return <LandlordProperties />;
        case 'financials':
          return <LandlordFinancials />;
        case 'maintenance':
          return <LandlordMaintenance />;
        case 'comms':
          return <LandlordDocsComms />;
        default:
          return <LandlordDashboard onNavigate={setActiveView} />;
      }
    }

    switch (activeView) {
      case 'financials':
        return <TenantFinancials />;
      case 'maintenance':
        return <TenantMaintenance />;
      case 'leases':
        return <TenantLeaseInspect />;
      case 'comms':
        return <TenantCommsDocs />;
      default:
        return <TenantDashboard onNavigate={setActiveView} />;
    }
  }

  return (
    <Layout key={user.id} activeView={activeView} onNavigate={setActiveView}>
      {renderContent()}
    </Layout>
  );
}
