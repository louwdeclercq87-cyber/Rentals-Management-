import { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { Layout } from './components/Layout.tsx';

// Agent Views
import { AgentDashboard } from './views/agent/AgentDashboard.tsx';
import { PropertiesView } from './views/agent/PropertiesView.tsx';
import { ApplicationsView } from './views/agent/ApplicationsView.tsx';
import { LeasesTrustView } from './views/agent/LeasesTrustView.tsx';
import { FinancialsView } from './views/agent/FinancialsView.tsx';
import { MaintenanceView } from './views/agent/MaintenanceView.tsx';
import { InspectionsView } from './views/agent/InspectionsView.tsx';
import { PeopleDirectoryView } from './views/agent/PeopleDirectoryView.tsx';
import { CommsDocsView } from './views/agent/CommsDocsView.tsx';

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
  const { user, loading } = useAuth();
  const [activeView, setActiveView] = useState('dashboard');

  useEffect(() => {
    setActiveView('dashboard');
  }, [user?.id]);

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

  function renderContent() {
    if (user!.role === 'agent') {
      switch (activeView) {
        case 'properties':
          return <PropertiesView />;
        case 'applications':
          return <ApplicationsView />;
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
    <Layout activeView={activeView} onNavigate={setActiveView}>
      {renderContent()}
    </Layout>
  );
}
