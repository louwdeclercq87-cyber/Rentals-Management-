import React, { useEffect, useState, useCallback } from 'react';
import { Building2, Plus, ShieldAlert, MapPin, BedDouble, Car, Maximize2, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatZAR, formatDateSA } from '../../api.ts';
import { StatusBadge, Modal, SlideOverDrawer } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Property, User } from '../../types.ts';

export function PropertiesView() {
  const { showToast } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [landlords, setLandlords] = useState<User[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [selectedProp, setSelectedProp] = useState<Property | null>(null);

  const [showAddProp, setShowAddProp] = useState(false);
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [showAddCoc, setShowAddCoc] = useState(false);

  const [propForm, setPropForm] = useState({
    landlord_id: '',
    name: '',
    category: 'Residential',
    street_address: '',
    suburb: '',
    city: 'Cape Town',
    province: 'Western Cape',
    municipal_account_ref: '',
    body_corporate_name: '',
    monthly_levy_estimate: '2500',
    commission_pct: '8.5',
    access_notes: '',
  });

  const [unitForm, setUnitForm] = useState({
    unit_number: '',
    unit_type: 'Apartment',
    bedrooms: '2',
    bathrooms: '2',
    parking_bays: '1',
    size_sqm: '85',
    market_rent: '16500',
    deposit_required: '33000',
    status: 'Vacant',
    electricity_type: 'Prepaid Meter',
    water_type: 'Municipal Billed',
    listing_headline: '',
  });

  const [cocForm, setCocForm] = useState({
    cert_type: 'Electrical COC',
    certificate_number: '',
    issued_by: '',
    issue_date: '2026-12-04',
    expiry_date: '2028-12-04',
    status: 'Valid',
    notes: '',
  });

  const loadData = useCallback(async () => {
    const [propRes, peopleRes] = await Promise.all([
      apiFetch<{ properties: Property[] }>('/api/properties'),
      apiFetch<{ landlords: User[] }>('/api/communications/people'),
    ]);
    setProperties(propRes.properties);
    setLandlords(peopleRes.landlords);
    if (peopleRes.landlords.length > 0 && !propForm.landlord_id) {
      setPropForm((prev) => ({ ...prev, landlord_id: String(peopleRes.landlords[0].id) }));
    }
    setSelectedProp((prev) => (prev ? propRes.properties.find((p) => p.id === prev.id) || null : null));
  }, [propForm.landlord_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = categoryFilter === 'All' ? properties : properties.filter((p) => p.category === categoryFilter);

  async function handleAddProperty(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/properties', { method: 'POST', body: JSON.stringify(propForm) });
      showToast(`Added property "${propForm.name}"`);
      setShowAddProp(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add property', 'error');
    }
  }

  async function handleAddUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProp) return;
    try {
      await apiFetch(`/api/properties/${selectedProp.id}/units`, { method: 'POST', body: JSON.stringify(unitForm) });
      showToast(`Added unit ${unitForm.unit_number} to ${selectedProp.name}`);
      setShowAddUnit(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add unit', 'error');
    }
  }

  async function handleAddCoc(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProp) return;
    try {
      await apiFetch('/api/properties/compliance', {
        method: 'POST',
        body: JSON.stringify({ ...cocForm, property_id: selectedProp.id }),
      });
      showToast(`Compliance certificate logged for ${selectedProp.name}`);
      setShowAddCoc(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log COC', 'error');
    }
  }

  async function markCocRenewed(cocId: number) {
    await apiFetch(`/api/properties/compliance/${cocId}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Valid', issue_date: '2026-12-04', expiry_date: '2028-12-04' }),
    });
    showToast('Compliance Certificate renewed and marked Valid until Dec 2028');
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Properties, Units & Compliance (COCs)</h2>
          <p className="text-sm text-slate-500">
            Manage residential complexes, freehold homes, mixed-use commercial units, levies, and statutory certificates.
          </p>
        </div>
        <button
          onClick={() => setShowAddProp(true)}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs self-start"
        >
          <Plus className="w-4 h-4" /> Add Property
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex gap-2">
        {['All', 'Residential', 'Mixed-Use', 'Commercial'].map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              categoryFilter === cat
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Properties Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {filtered.map((prop) => {
          const occupied = prop.units.filter((u) => u.status === 'Occupied').length;
          const cocAlerts = prop.compliance.filter((c) => c.status !== 'Valid').length;
          return (
            <div
              key={prop.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden hover:border-slate-300 transition-all"
            >
              <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">{prop.name}</h3>
                    <StatusBadge value={prop.category} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {prop.street_address}, {prop.suburb}, {prop.city} ({prop.province})
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Owner: <strong className="text-slate-800">{prop.landlord_entity || prop.landlord_name}</strong> • Mandate {prop.commission_pct}%
                  </p>
                </div>
                <button
                  onClick={() => setSelectedProp(prop)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-900 hover:text-white text-xs font-bold text-slate-700 transition-colors shrink-0"
                >
                  360° Manage →
                </button>
              </div>

              {/* Units preview list */}
              <div className="divide-y divide-slate-100">
                {prop.units.map((u) => (
                  <div key={u.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{u.unit_number}</span>
                        <span className="text-slate-500">{u.unit_type}</span>
                        <span className="text-slate-400">• {u.size_sqm} m²</span>
                      </div>
                      <p className="text-slate-500 truncate mt-0.5">
                        {u.tenant_name ? `Tenant: ${u.tenant_name} (Ends ${formatDateSA(u.lease_end_date)})` : u.listing_headline || 'Available for letting'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-bold text-slate-900 tabular-nums">{formatZAR(u.lease_rent || u.market_rent)}</span>
                      <StatusBadge value={u.status} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  Occupancy: <strong>{occupied}/{prop.units.length}</strong> • Levy Est: <strong>{formatZAR(prop.monthly_levy_estimate)}</strong>
                </span>
                {cocAlerts > 0 ? (
                  <span className="text-rose-700 font-bold flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" /> {cocAlerts} COC Alert{cocAlerts > 1 ? 's' : ''}
                  </span>
                ) : (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> All COCs Valid
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 360 Property Slide-Over Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedProp)}
        onClose={() => setSelectedProp(null)}
        title={selectedProp?.name || ''}
        subtitle={selectedProp ? `${selectedProp.street_address}, ${selectedProp.suburb}, ${selectedProp.city}` : ''}
      >
        {selectedProp && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-slate-500">Landlord / Entity</p>
                <p className="font-bold text-slate-900 mt-0.5">{selectedProp.landlord_entity || selectedProp.landlord_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Municipal Account Ref</p>
                <p className="font-mono font-bold text-slate-900 mt-0.5">{selectedProp.municipal_account_ref || 'N/A'}</p>
              </div>
              <div>
                <p className="text-slate-500">Body Corporate / HOA</p>
                <p className="font-bold text-slate-900 mt-0.5">{selectedProp.body_corporate_name || 'Freehold'}</p>
              </div>
              <div>
                <p className="text-slate-500">Access & Key Notes</p>
                <p className="text-slate-700 mt-0.5">{selectedProp.access_notes || 'No access notes'}</p>
              </div>
            </div>

            {/* Units Section */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-emerald-600" /> Units ({selectedProp.units.length})
                </h4>
                <button
                  onClick={() => setShowAddUnit(true)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                >
                  + Add Unit
                </button>
              </div>
              <div className="space-y-2.5">
                {selectedProp.units.map((u) => (
                  <div key={u.id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{u.unit_number}</span>
                        <StatusBadge value={u.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /> {u.bedrooms} Bed / {u.bathrooms} Bath</span>
                        <span className="flex items-center gap-1"><Car className="w-3.5 h-3.5" /> {u.parking_bays} Bays</span>
                        <span className="flex items-center gap-1"><Maximize2 className="w-3.5 h-3.5" /> {u.size_sqm} m²</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Electricity: {u.electricity_type} • Water: {u.water_type}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-slate-900 tabular-nums">{formatZAR(u.market_rent)}/mo</p>
                      <p className="text-[11px] text-slate-500">Deposit: {formatZAR(u.deposit_required)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Statutory Compliance COCs */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" /> Compliance Certificates (COCs)
                </h4>
                <button
                  onClick={() => setShowAddCoc(true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                >
                  + Log Certificate
                </button>
              </div>
              <div className="space-y-2.5">
                {selectedProp.compliance.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900">{c.cert_type}</span>
                        <StatusBadge value={c.status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Cert #: <span className="font-mono">{c.certificate_number}</span> • Issued by {c.issued_by}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Valid: {formatDateSA(c.issue_date)} → <strong>{formatDateSA(c.expiry_date)}</strong>
                      </p>
                      {c.notes && <p className="text-xs text-slate-500 mt-1 italic">{c.notes}</p>}
                    </div>
                    {c.status !== 'Valid' && (
                      <button
                        onClick={() => markCocRenewed(c.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
                      >
                        Mark Renewed
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      {/* Add Property Modal */}
      <Modal open={showAddProp} onClose={() => setShowAddProp(false)} title="Add Managed Property">
        <form onSubmit={handleAddProperty} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Property Name *</label>
              <input required value={propForm.name} onChange={(e) => setPropForm({ ...propForm, name: e.target.value })} placeholder="e.g. Claremont Mews" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Landlord *</label>
              <select value={propForm.landlord_id} onChange={(e) => setPropForm({ ...propForm, landlord_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                {landlords.map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.entity_name})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
              <select value={propForm.category} onChange={(e) => setPropForm({ ...propForm, category: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option value="Residential">Residential</option>
                <option value="Mixed-Use">Mixed-Use</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Street Address *</label>
              <input required value={propForm.street_address} onChange={(e) => setPropForm({ ...propForm, street_address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Suburb *</label>
              <input required value={propForm.suburb} onChange={(e) => setPropForm({ ...propForm, suburb: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">City *</label>
              <input required value={propForm.city} onChange={(e) => setPropForm({ ...propForm, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Province</label>
              <select value={propForm.province} onChange={(e) => setPropForm({ ...propForm, province: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Western Cape</option>
                <option>Gauteng</option>
                <option>KwaZulu-Natal</option>
                <option>Eastern Cape</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Municipal Account</label>
              <input value={propForm.municipal_account_ref} onChange={(e) => setPropForm({ ...propForm, municipal_account_ref: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Levy (R)</label>
              <input type="number" value={propForm.monthly_levy_estimate} onChange={(e) => setPropForm({ ...propForm, monthly_levy_estimate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Commission %</label>
              <input type="number" step="0.5" value={propForm.commission_pct} onChange={(e) => setPropForm({ ...propForm, commission_pct: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddProp(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Save Property</button>
          </div>
        </form>
      </Modal>

      {/* Add Unit Modal */}
      <Modal open={showAddUnit} onClose={() => setShowAddUnit(false)} title={`Add Unit to ${selectedProp?.name || ''}`}>
        <form onSubmit={handleAddUnit} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Unit Number *</label>
              <input required value={unitForm.unit_number} onChange={(e) => setUnitForm({ ...unitForm, unit_number: e.target.value })} placeholder="e.g. Apt 405" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Unit Type</label>
              <select value={unitForm.unit_type} onChange={(e) => setUnitForm({ ...unitForm, unit_type: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Apartment</option>
                <option>Townhouse</option>
                <option>Freehold House</option>
                <option>Commercial Retail</option>
                <option>Commercial Office</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Beds</label>
              <input type="number" value={unitForm.bedrooms} onChange={(e) => setUnitForm({ ...unitForm, bedrooms: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Baths</label>
              <input type="number" step="0.5" value={unitForm.bathrooms} onChange={(e) => setUnitForm({ ...unitForm, bathrooms: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Parking</label>
              <input type="number" value={unitForm.parking_bays} onChange={(e) => setUnitForm({ ...unitForm, parking_bays: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Size m²</label>
              <input type="number" value={unitForm.size_sqm} onChange={(e) => setUnitForm({ ...unitForm, size_sqm: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Market Rent (R/mo) *</label>
              <input required type="number" value={unitForm.market_rent} onChange={(e) => setUnitForm({ ...unitForm, market_rent: e.target.value, deposit_required: String(Number(e.target.value) * 2) })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Deposit Required (R)</label>
              <input type="number" value={unitForm.deposit_required} onChange={(e) => setUnitForm({ ...unitForm, deposit_required: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddUnit(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Create Unit</button>
          </div>
        </form>
      </Modal>

      {/* Add COC Modal */}
      <Modal open={showAddCoc} onClose={() => setShowAddCoc(false)} title="Log Compliance Certificate (COC)">
        <form onSubmit={handleAddCoc} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Certificate Type</label>
              <select value={cocForm.cert_type} onChange={(e) => setCocForm({ ...cocForm, cert_type: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Electrical COC</option>
                <option>Gas COC</option>
                <option>Water/Plumbing COC</option>
                <option>Beetle/Entomologist</option>
                <option>Fire Safety COC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Certificate Number *</label>
              <input required value={cocForm.certificate_number} onChange={(e) => setCocForm({ ...cocForm, certificate_number: e.target.value })} placeholder="ECOC-WC-12345" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Issuing Contractor / Reg #</label>
            <input required value={cocForm.issued_by} onChange={(e) => setCocForm({ ...cocForm, issued_by: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Issue Date</label>
              <input type="date" value={cocForm.issue_date} onChange={(e) => setCocForm({ ...cocForm, issue_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Expiry Date</label>
              <input type="date" value={cocForm.expiry_date} onChange={(e) => setCocForm({ ...cocForm, expiry_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddCoc(false)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold">Save Certificate</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
