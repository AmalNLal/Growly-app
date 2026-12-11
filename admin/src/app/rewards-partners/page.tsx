// ============================================================================
// Admin Page 3 — Rewards & Partners Management
// Features:
// - Add or edit partner reward campaigns
// - Define eligibility (milestone sessions required)
// - Set redemption limits
// - Disable expired offers
// - View reward fulfillment status
// ============================================================================

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AdminActor, recordAdminAuditEvent } from '../../lib/adminAuth';

interface PartnerCampaign {
  id: string;
  partnerName: string;
  title: string;
  requiredSessions: number;
  redemptionLimit: number;
  fulfilledCount: number;
  active: boolean;
}

export default function AdminRewardsPartnersPage() {
  const currentAdmin: AdminActor = {
    id: 'admin-1',
    email: 'admin@growly.app',
    isAdmin: true,
  };

  const [campaigns, setCampaigns] = useState<PartnerCampaign[]>([
    {
      id: 'camp-401',
      partnerName: 'Quiet Pages Bookstore',
      title: '1-Month Community Library Pass',
      requiredSessions: 12,
      redemptionLimit: 100,
      fulfilledCount: 14,
      active: false, // Disabled until genuine redemption arrangement is activated
    },
  ]);

  const [partnerName, setPartnerName] = useState('');
  const [title, setTitle] = useState('');
  const [requiredSessions, setRequiredSessions] = useState('12');
  const [redemptionLimit, setRedemptionLimit] = useState('50');

  const handleAddCampaign = () => {
    if (!partnerName.trim() || !title.trim()) return;
    const newCamp: PartnerCampaign = {
      id: `camp-${Date.now()}`,
      partnerName: partnerName.trim(),
      title: title.trim(),
      requiredSessions: Number(requiredSessions) || 12,
      redemptionLimit: Number(redemptionLimit) || 50,
      fulfilledCount: 0,
      active: true,
    };
    setCampaigns((prev) => [newCamp, ...prev]);
    recordAdminAuditEvent({
      actor: currentAdmin,
      action: 'partner_campaign_created',
      resourceType: 'reward',
      resourceId: newCamp.id,
    });
    setPartnerName('');
    setTitle('');
  };

  const handleToggleActive = (id: string) => {
    setCampaigns((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextActive = !c.active;
        recordAdminAuditEvent({
          actor: currentAdmin,
          action: nextActive ? 'partner_campaign_enabled' : 'partner_campaign_disabled',
          resourceType: 'reward',
          resourceId: id,
        });
        return { ...c, active: nextActive };
      })
    );
  };

  return (
    <main className="admin-page">
      <header className="page-header">
        <Link className="back-link" href="/">← Back to overview</Link>
        <div className="page-label">Positive reinforcement</div>
        <h1>Motivation &amp; Rewards</h1>
        <p>Celebrate consistency with useful, verified rewards that never make members feel pressured.</p>
      </header>

      <section style={{ background: '#FFFFFF', padding: 20, borderRadius: 12, marginBottom: 24 }}>
        <h2>Create a partner reward</h2>
        <div style={{ display: 'grid', gap: 10, maxWidth: 480 }}>
          <input
            placeholder="Partner Name (e.g. City Aquatic Club)"
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #DCE2DE' }}
          />
          <input
            placeholder="Reward Offer Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #DCE2DE' }}
          />
          <input
            type="number"
            placeholder="Required completed sessions"
            value={requiredSessions}
            onChange={(e) => setRequiredSessions(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #DCE2DE' }}
          />
          <input
            type="number"
            placeholder="Max Redemptions"
            value={redemptionLimit}
            onChange={(e) => setRedemptionLimit(e.target.value)}
            style={{ padding: 10, borderRadius: 8, border: '1px solid #DCE2DE' }}
          />
          <button
            onClick={handleAddCampaign}
            style={{
              background: '#398D74',
              color: '#FFF',
              border: 'none',
              borderRadius: 999,
              padding: '10px 18px',
              cursor: 'pointer',
            }}
          >
            Save Partner Campaign
          </button>
        </div>
      </section>

      <section style={{ background: '#FFFFFF', padding: 20, borderRadius: 12 }}>
        <h2>Configured rewards</h2>
        {campaigns.map((c) => (
          <div key={c.id} style={{ padding: 14, borderBottom: '1px solid #E9EDEA' }}>
            <strong>{c.title}</strong> — by {c.partnerName}
            <p>
              Eligibility: {c.requiredSessions} sessions • Redemptions: {c.fulfilledCount}/{c.redemptionLimit} • Status:{' '}
              <strong>{c.active ? 'Active' : 'Disabled'}</strong>
            </p>
            <button onClick={() => handleToggleActive(c.id)}>
              {c.active ? 'Disable Campaign' : 'Enable Campaign'}
            </button>
          </div>
        ))}
      </section>
    </main>
  );
}
