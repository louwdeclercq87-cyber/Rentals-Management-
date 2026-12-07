import React, { useEffect, useState, useCallback } from 'react';
import {
  Megaphone, Share2, Sparkles, Send, Clock, Eye, Copy, Trash2, Link2, CheckCircle2,
  BedDouble, Car, Maximize2, MapPin, Globe, BarChart3, Plus,
} from 'lucide-react';
import { apiFetch, formatZAR } from '../../api.ts';
import { StatCard, StatusBadge, TabBar, Modal } from '../../components/ui.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import type { SocialAccount, MarketingPost, Property } from '../../types.ts';

interface MarketingResponse {
  accounts: SocialAccount[];
  posts: MarketingPost[];
  stats: {
    connectedChannels: number;
    totalChannels: number;
    publishedPosts: number;
    scheduledPosts: number;
    totalReach: number;
    totalInquiries: number;
  };
}

const THEME_GRADIENTS: Record<string, string> = {
  emerald: 'from-emerald-900 via-emerald-800 to-teal-900',
  indigo: 'from-indigo-950 via-indigo-900 to-slate-900',
  amber: 'from-amber-900 via-amber-800 to-stone-900',
  slate: 'from-slate-950 via-slate-800 to-slate-900',
};

export function MarketingView() {
  const { showToast, refreshBadges } = useAuth();
  const [tab, setTab] = useState('posts');
  const [data, setData] = useState<MarketingResponse | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');

  // Connect Social Account modal
  const [editingAccount, setEditingAccount] = useState<SocialAccount | null>(null);
  const [inquiryPost, setInquiryPost] = useState<MarketingPost | null>(null);
  const [inquiryForm, setInquiryForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    platform: 'Instagram',
    temperature: 'Hot',
    notes: '',
  });
  const [accForm, setAccForm] = useState({
    handle: '',
    page_name: '',
    profile_url: '',
    followers_count: '0',
    status: 'Connected' as 'Connected' | 'Disconnected',
  });

  // Post Composer state
  const [composer, setComposer] = useState({
    unit_id: '',
    title: '',
    caption: '',
    hashtags: '#CapeTownRentals #ToLetSA #PropPulseSA',
    cta_label: 'Book a Viewing',
    platforms: ['Instagram', 'Facebook'] as string[],
    banner_theme: 'emerald' as 'emerald' | 'indigo' | 'amber' | 'slate',
    status: 'Published' as 'Draft' | 'Scheduled' | 'Published',
    scheduled_for: '2026-12-10 09:00',
  });

  const loadData = useCallback(async () => {
    const [mRes, pRes] = await Promise.all([
      apiFetch<MarketingResponse>('/api/marketing'),
      apiFetch<{ properties: Property[] }>('/api/properties'),
    ]);
    setData(mRes);
    setProperties(pRes.properties);

    const units = pRes.properties.flatMap((p) => p.units);
    if (units.length > 0 && !composer.unit_id) {
      const preferred = units.find((u) => u.status === 'Vacant') || units[0];
      setComposer((prev) => ({ ...prev, unit_id: String(preferred.id) }));
    }
  }, [composer.unit_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allUnits = properties.flatMap((p) =>
    p.units.map((u) => ({
      ...u,
      property_id: p.id,
      property_name: p.name,
      suburb: p.suburb,
      city: p.city,
      property_category: p.category,
    }))
  );

  const selectedUnit = allUnits.find((u) => String(u.id) === composer.unit_id) || allUnits[0] || null;

  function autoGenerateCopy() {
    if (!selectedUnit) return;
    const isCommercial = selectedUnit.unit_type.toLowerCase().includes('commercial');
    const title = `${selectedUnit.suburb} ${selectedUnit.unit_type} — ${selectedUnit.unit_number} at ${selectedUnit.property_name}`;
    const specs = isCommercial
      ? `${selectedUnit.size_sqm} m² prime ${selectedUnit.unit_type.toLowerCase()} space with ${selectedUnit.parking_bays} parking bays & ${selectedUnit.electricity_type.toLowerCase()}`
      : `${selectedUnit.bedrooms}-bed, ${selectedUnit.bathrooms}-bath ${selectedUnit.unit_type.toLowerCase()} (${selectedUnit.size_sqm} m²) with ${selectedUnit.parking_bays} parking bay${selectedUnit.parking_bays === 1 ? '' : 's'} & ${selectedUnit.electricity_type.toLowerCase()}`;
    const headline = selectedUnit.listing_headline ? `${selectedUnit.listing_headline}. ` : '';
    const caption = `NEW TO LET in ${selectedUnit.suburb}, ${selectedUnit.city}! ${headline}Featuring a ${specs}. Available at ${formatZAR(selectedUnit.market_rent)}/month (Deposit: ${formatZAR(selectedUnit.deposit_required)}). Message us directly or tap below to book a private viewing!`;
    const suburbTag = selectedUnit.suburb.replace(/[^a-zA-Z0-9]/g, '');
    const cityTag = selectedUnit.city.replace(/[^a-zA-Z0-9]/g, '');
    const hashtags = `#${suburbTag}Rentals #${cityTag}Property #ToLetSA #SouthAfricaRentals #PropPulseSA`;

    setComposer((prev) => ({
      ...prev,
      title,
      caption,
      hashtags,
    }));
    showToast('Listing copy & South African hashtags generated from unit specs!');
  }

  function togglePlatform(platform: string) {
    setComposer((prev) => {
      const exists = prev.platforms.includes(platform);
      if (exists && prev.platforms.length === 1) return prev;
      return {
        ...prev,
        platforms: exists ? prev.platforms.filter((p) => p !== platform) : [...prev.platforms, platform],
      };
    });
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUnit) return;
    try {
      await apiFetch('/api/marketing/posts', {
        method: 'POST',
        body: JSON.stringify({
          ...composer,
          property_id: selectedUnit.property_id,
          unit_id: selectedUnit.id,
        }),
      });
      showToast(
        composer.status === 'Published'
          ? `Published post to ${composer.platforms.join(', ')}!`
          : composer.status === 'Scheduled'
          ? `Post scheduled for ${composer.scheduled_for}.`
          : 'Post saved as draft.'
      );
      setComposer((prev) => ({ ...prev, title: '', caption: '' }));
      setTab('posts');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create post', 'error');
    }
  }

  async function publishNow(post: MarketingPost) {
    await apiFetch(`/api/marketing/posts/${post.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'Published' }),
    });
    showToast(`Published "${post.title}" to ${post.platforms.join(', ')}!`);
    await loadData();
  }

  async function deletePost(postId: number) {
    if (!confirm('Delete this marketing post?')) return;
    await apiFetch(`/api/marketing/posts/${postId}`, { method: 'DELETE' });
    showToast('Post deleted.');
    await loadData();
  }

  async function copyCaption(post: MarketingPost) {
    const text = `${post.title}\n\n${post.caption}\n\n${post.hashtags}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Post caption & hashtags copied to clipboard!');
    } catch {
      showToast('Caption ready to copy.', 'info');
    }
  }

  function openAccountModal(acc: SocialAccount) {
    setEditingAccount(acc);
    setAccForm({
      handle: acc.handle,
      page_name: acc.page_name,
      profile_url: acc.profile_url,
      followers_count: String(acc.followers_count || 0),
      status: acc.status === 'Connected' ? 'Connected' : 'Connected',
    });
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAccount) return;
    await apiFetch(`/api/marketing/accounts/${editingAccount.id}`, {
      method: 'PUT',
      body: JSON.stringify(accForm),
    });
    showToast(`${editingAccount.platform} updated (${accForm.status}).`);
    setEditingAccount(null);
    await loadData();
  }

  async function toggleDisconnect(acc: SocialAccount) {
    const next = acc.status === 'Connected' ? 'Disconnected' : 'Connected';
    await apiFetch(`/api/marketing/accounts/${acc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: next }),
    });
    showToast(`${acc.platform} ${next.toLowerCase()}.`);
    await loadData();
  }

  async function handleLogInquiry(e: React.FormEvent) {
    e.preventDefault();
    if (!inquiryPost) return;
    await apiFetch(`/api/marketing/posts/${inquiryPost.id}/log-inquiry`, {
      method: 'POST',
      body: JSON.stringify(inquiryForm),
    });
    showToast(`Logged "${inquiryForm.full_name}" as a ${inquiryForm.temperature} Lead in Leads & Viewings!`);
    setInquiryPost(null);
    setInquiryForm({ full_name: '', phone: '', email: '', platform: 'Instagram', temperature: 'Hot', notes: '' });
    await loadData();
    await refreshBadges();
  }

  if (!data) {
    return <div className="p-8 text-sm text-slate-500">Loading marketing & social hub...</div>;
  }

  const { accounts, posts, stats } = data;
  const connectedAccounts = accounts.filter((a) => a.status === 'Connected');
  const filteredPosts = statusFilter === 'All' ? posts : posts.filter((p) => p.status === statusFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Property Marketing & Social Media Hub</h2>
          <p className="text-sm text-slate-500">
            Connect your agency & agent social channels, auto-generate rental listing posts from live unit specs, and publish or schedule campaigns.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('socials')}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5"
          >
            <Link2 className="w-4 h-4 text-emerald-600" /> Connected Socials ({stats.connectedChannels}/{stats.totalChannels})
          </button>
          <button
            onClick={() => setTab('create')}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4" /> Create Property Post
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Connected Socials"
          value={`${stats.connectedChannels} / ${stats.totalChannels}`}
          subtext="Instagram, Facebook, LinkedIn, WhatsApp & Portals"
          icon={<Share2 className="w-5 h-5" />}
          tone="emerald"
          onClick={() => setTab('socials')}
        />
        <StatCard
          label="Published Posts"
          value={stats.publishedPosts}
          subtext="Live property campaigns across socials"
          icon={<Megaphone className="w-5 h-5" />}
          tone="indigo"
          onClick={() => setTab('posts')}
        />
        <StatCard
          label="Scheduled Queue"
          value={stats.scheduledPosts}
          subtext="Upcoming auto-queued posts"
          icon={<Clock className="w-5 h-5" />}
          tone="amber"
          onClick={() => {
            setTab('posts');
            setStatusFilter('Scheduled');
          }}
        />
        <StatCard
          label="Total Reach & Inquiries"
          value={stats.totalReach.toLocaleString('en-ZA')}
          subtext={`${stats.totalInquiries} viewing inquiries generated`}
          icon={<BarChart3 className="w-5 h-5" />}
          tone="slate"
        />
      </div>

      <TabBar
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'posts', label: 'Property Posts & Campaigns', count: posts.length },
          { id: 'create', label: 'Create Post Studio' },
          { id: 'socials', label: 'Connected Social Accounts', count: stats.connectedChannels },
        ]}
      />

      {/* TAB 1: POSTS FEED */}
      {tab === 'posts' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {['All', 'Published', 'Scheduled', 'Draft'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  statusFilter === st
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredPosts.map((post) => (
              <div key={post.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
                <div>
                  {/* Visual Property Card Banner */}
                  <div className={`p-5 bg-gradient-to-br ${THEME_GRADIENTS[post.banner_theme] || THEME_GRADIENTS.emerald} text-white`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold uppercase tracking-wider">
                        To Let • {post.suburb}, {post.city}
                      </span>
                      <StatusBadge value={post.status} />
                    </div>
                    <h3 className="text-lg font-extrabold mt-3 leading-snug">{post.title}</h3>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-white/85">
                      {post.market_rent && <span className="font-extrabold text-white text-sm">{formatZAR(post.market_rent)}/mo</span>}
                      {post.bedrooms !== null && post.bedrooms > 0 && (
                        <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" /> {post.bedrooms} Bed</span>
                      )}
                      {post.parking_bays !== null && (
                        <span className="flex items-center gap-1"><Car className="w-3.5 h-3.5" /> {post.parking_bays} Bay</span>
                      )}
                      {post.size_sqm && (
                        <span className="flex items-center gap-1"><Maximize2 className="w-3.5 h-3.5" /> {post.size_sqm} m²</span>
                      )}
                    </div>
                  </div>

                  {/* Post Copy */}
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {post.platforms.map((pl) => (
                        <span key={pl} className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold border border-slate-200">
                          {pl}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{post.caption}</p>
                    {post.hashtags && <p className="text-xs font-semibold text-indigo-700">{post.hashtags}</p>}

                    {post.status === 'Published' ? (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center text-xs">
                        <div className="p-2 rounded-xl bg-slate-50">
                          <p className="text-[10px] font-bold uppercase text-slate-400">Reach</p>
                          <p className="font-extrabold text-slate-900 tabular-nums">{post.reach_count.toLocaleString('en-ZA')}</p>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50">
                          <p className="text-[10px] font-bold uppercase text-slate-400">Link Clicks</p>
                          <p className="font-extrabold text-slate-900 tabular-nums">{post.clicks_count}</p>
                        </div>
                        <div className="p-2 rounded-xl bg-emerald-50">
                          <p className="text-[10px] font-bold uppercase text-emerald-600">Inquiries</p>
                          <p className="font-extrabold text-emerald-800 tabular-nums">{post.inquiries_count}</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-700 font-semibold flex items-center gap-1 pt-1">
                        <Clock className="w-3.5 h-3.5" />
                        {post.status === 'Scheduled' ? `Scheduled for ${post.scheduled_for}` : 'Saved as Draft — not yet published'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-slate-500">By {post.created_by}</span>
                  <div className="flex items-center gap-1.5">
                    {post.status === 'Published' && (
                      <button
                        onClick={() => {
                          setInquiryPost(post);
                          setInquiryForm((prev) => ({
                            ...prev,
                            platform: post.platforms[0] || 'Instagram',
                          }));
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Log Lead
                      </button>
                    )}
                    {post.status !== 'Published' && (
                      <button
                        onClick={() => publishNow(post)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" /> Publish Now
                      </button>
                    )}
                    <button
                      onClick={() => copyCaption(post)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <button
                      onClick={() => deletePost(post.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      title="Delete post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: CREATE POST STUDIO (COMPOSER + LIVE PREVIEW) */}
      {tab === 'create' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreatePost} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-slate-900">Compose Property Social Post</h3>
              <button
                type="button"
                onClick={autoGenerateCopy}
                className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" /> Auto-Generate Listing Copy
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Select Property & Unit *</label>
              <select
                value={composer.unit_id}
                onChange={(e) => setComposer({ ...composer, unit_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {allUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.property_name} — {u.unit_number} ({formatZAR(u.market_rent)}/mo • {u.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Publish to Social Channels *</label>
              <div className="flex flex-wrap gap-2">
                {accounts.map((acc) => {
                  const selected = composer.platforms.includes(acc.platform);
                  const isConnected = acc.status === 'Connected';
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => togglePlatform(acc.platform)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                        selected
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span>{acc.platform}</span>
                      {!isConnected && <span className="text-[10px] opacity-75">(Offline)</span>}
                    </button>
                  );
                })}
              </div>
              {connectedAccounts.length === 0 && (
                <p className="text-xs text-amber-700 mt-1">Tip: Connect your social handles under the Connected Social Accounts tab.</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Post Headline *</label>
              <input
                required
                value={composer.title}
                onChange={(e) => setComposer({ ...composer, title: e.target.value })}
                placeholder="e.g. Modern 1-Bed Sea Point Apartment — Steps from the Promenade!"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Social Post Caption *</label>
              <textarea
                required
                rows={4}
                value={composer.caption}
                onChange={(e) => setComposer({ ...composer, caption: e.target.value })}
                placeholder="Write engaging listing copy or click 'Auto-Generate Listing Copy' above..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Hashtags</label>
                <input
                  value={composer.hashtags}
                  onChange={(e) => setComposer({ ...composer, hashtags: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-indigo-700 font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Call-to-Action Button</label>
                <select
                  value={composer.cta_label}
                  onChange={(e) => setComposer({ ...composer, cta_label: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option>Book a Viewing</option>
                  <option>WhatsApp Agent</option>
                  <option>Apply Online</option>
                  <option>Request Video Tour</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Card Theme</label>
                <select
                  value={composer.banner_theme}
                  onChange={(e) => setComposer({ ...composer, banner_theme: e.target.value as 'emerald' | 'indigo' | 'amber' | 'slate' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="emerald">Emerald Luxury</option>
                  <option value="indigo">Indigo Modern</option>
                  <option value="amber">Warm Gold</option>
                  <option value="slate">Executive Slate</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Publish Mode</label>
                <select
                  value={composer.status}
                  onChange={(e) => setComposer({ ...composer, status: e.target.value as 'Draft' | 'Scheduled' | 'Published' })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="Published">Publish Immediately</option>
                  <option value="Scheduled">Schedule for Later</option>
                  <option value="Draft">Save as Draft</option>
                </select>
              </div>
              {composer.status === 'Scheduled' && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Schedule Date/Time</label>
                  <input
                    value={composer.scheduled_for}
                    onChange={(e) => setComposer({ ...composer, scheduled_for: e.target.value })}
                    placeholder="2026-12-10 09:00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
              >
                <Send className="w-4 h-4" />
                {composer.status === 'Published' ? 'Publish Property Post' : composer.status === 'Scheduled' ? 'Schedule Post' : 'Save Draft'}
              </button>
            </div>
          </form>

          {/* Live Social Post Preview */}
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-emerald-600" /> Live Social Post Preview
            </p>
            <div className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-slate-900 text-emerald-400 font-extrabold text-xs flex items-center justify-center">
                    PP
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">PropPulse Rentals SA</p>
                    <p className="text-[10px] text-slate-500">{composer.platforms.join(' • ')}</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Preview
                </span>
              </div>

              <div className={`p-6 bg-gradient-to-br ${THEME_GRADIENTS[composer.banner_theme]} text-white space-y-3`}>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase">
                  <MapPin className="w-3 h-3" /> {selectedUnit ? `${selectedUnit.suburb}, ${selectedUnit.city}` : 'South Africa'}
                </span>
                <h4 className="text-xl font-extrabold leading-tight">
                  {composer.title || (selectedUnit ? `${selectedUnit.unit_number} at ${selectedUnit.property_name}` : 'Your Listing Headline')}
                </h4>
                {selectedUnit && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-white/90 pt-1">
                    <span className="px-2.5 py-1 rounded-lg bg-white text-slate-900 font-extrabold">
                      {formatZAR(selectedUnit.market_rent)}/mo
                    </span>
                    {selectedUnit.bedrooms > 0 && <span>{selectedUnit.bedrooms} Bed</span>}
                    <span>{selectedUnit.bathrooms} Bath</span>
                    <span>{selectedUnit.size_sqm} m²</span>
                  </div>
                )}
              </div>

              <div className="p-4 space-y-3 text-xs">
                <p className="text-slate-800 leading-relaxed whitespace-pre-line">
                  {composer.caption || 'Your property caption will appear here. Click "Auto-Generate Listing Copy" to populate it instantly from unit details.'}
                </p>
                {composer.hashtags && <p className="font-semibold text-indigo-700">{composer.hashtags}</p>}
                <div className="pt-2">
                  <div className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-center font-bold text-xs">
                    {composer.cta_label} →
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CONNECTED SOCIAL ACCOUNTS */}
      {tab === 'socials' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const connected = acc.status === 'Connected';
            return (
              <div
                key={acc.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 ${
                  connected ? 'border-emerald-200' : 'border-slate-200'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{acc.platform}</h3>
                      <p className="text-xs font-semibold text-slate-600">{acc.page_name || 'Not configured'}</p>
                    </div>
                    <StatusBadge value={acc.status} />
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs space-y-1">
                    <p><strong>Handle / Account:</strong> <span className="font-mono">{acc.handle || '—'}</span></p>
                    <p className="flex items-center gap-1 text-slate-600 truncate">
                      <Globe className="w-3.5 h-3.5 shrink-0 text-slate-400" /> {acc.profile_url || 'No URL linked'}
                    </p>
                    {acc.followers_count > 0 && (
                      <p><strong>Audience:</strong> {acc.followers_count.toLocaleString('en-ZA')} followers</p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => openAccountModal(acc)}
                    className="flex-1 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    {connected ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Link2 className="w-3.5 h-3.5" />}
                    {connected ? 'Configure Handle' : 'Connect Account'}
                  </button>
                  {connected && (
                    <button
                      onClick={() => toggleDisconnect(acc)}
                      className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                    >
                      Disconnect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Connect / Configure Social Account Modal */}
      <Modal
        open={Boolean(editingAccount)}
        onClose={() => setEditingAccount(null)}
        title={`Connect ${editingAccount?.platform || 'Social'} Account`}
        subtitle="Link your agency or agent profile so property posts can publish directly to this channel."
      >
        <form onSubmit={handleSaveAccount} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Handle / Phone / Feed ID *</label>
              <input required value={accForm.handle} onChange={(e) => setAccForm({ ...accForm, handle: e.target.value })} placeholder="@proppulse.sa" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Page / Display Name *</label>
              <input required value={accForm.page_name} onChange={(e) => setAccForm({ ...accForm, page_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Profile URL</label>
              <input value={accForm.profile_url} onChange={(e) => setAccForm({ ...accForm, profile_url: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Followers / Audience</label>
              <input type="number" value={accForm.followers_count} onChange={(e) => setAccForm({ ...accForm, followers_count: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingAccount(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">
              Save & Connect
            </button>
          </div>
        </form>
      </Modal>

      {/* Log Social Inquiry Directly to Leads Pipeline */}
      <Modal
        open={Boolean(inquiryPost)}
        onClose={() => setInquiryPost(null)}
        title="Log Social Inquiry to Leads"
        subtitle={inquiryPost ? `From post: ${inquiryPost.title}` : ''}
      >
        <form onSubmit={handleLogInquiry} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Prospect Full Name *</label>
              <input required value={inquiryForm.full_name} onChange={(e) => setInquiryForm({ ...inquiryForm, full_name: e.target.value })} placeholder="e.g. Nandi Khumalo" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Lead Rating</label>
              <select value={inquiryForm.temperature} onChange={(e) => setInquiryForm({ ...inquiryForm, temperature: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold">
                <option value="Hot">Hot Lead</option>
                <option value="Warm">Warm Lead</option>
                <option value="Cold">Cold Lead</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Phone / WhatsApp</label>
              <input value={inquiryForm.phone} onChange={(e) => setInquiryForm({ ...inquiryForm, phone: e.target.value })} placeholder="+27 82 ..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Source Channel</label>
              <select value={inquiryForm.platform} onChange={(e) => setInquiryForm({ ...inquiryForm, platform: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300">
                <option>Instagram</option>
                <option>Facebook</option>
                <option>LinkedIn</option>
                <option>WhatsApp Business</option>
                <option>TikTok</option>
                <option>Property24</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Message / Inquiry Notes</label>
            <textarea rows={2} value={inquiryForm.notes} onChange={(e) => setInquiryForm({ ...inquiryForm, notes: e.target.value })} placeholder="e.g. Asked for Saturday viewing slot..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setInquiryPost(null)} className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
              Add to Leads & Viewings
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
