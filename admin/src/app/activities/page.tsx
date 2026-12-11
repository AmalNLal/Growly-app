// ============================================================================
// Admin Page 2 — Activities & Community Moderation
// Features:
// - View reported public activities
// - Review problematic activity listings
// - Remove unsafe activity listings
// - Monitor suspicious matching behavior
// ============================================================================

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AdminActor, recordAdminAuditEvent } from '../../lib/adminAuth';

interface PublicActivityListing {
  id: string;
  title: string;
  category: string;
  organizerId: string;
  venueLabel: string;
  flaggedReason?: string;
  status: 'available' | 'removed_by_admin';
}

export default function AdminActivitiesPage() {
  const currentAdmin: AdminActor = {
    id: 'admin-1',
    email: 'admin@growly.app',
    isAdmin: true,
  };

  const [listings, setListings] = useState<PublicActivityListing[]>([
    {
      id: 'act-301',
      title: 'Morning Lap Swim at Central Pool',
      category: 'swim',
      organizerId: 'user-101',
      venueLabel: 'Central Community Pool (Approved)',
      status: 'available',
    },
    {
      id: 'act-302',
      title: 'Unverified Late Night Meetup',
      category: 'other',
      organizerId: 'user-102',
      venueLabel: 'Unapproved private address',
      flaggedReason: 'Unapproved venue & multiple rapid match requests',
      status: 'available',
    },
  ]);

  const handleRemoveUnsafeListing = (activityId: string) => {
    setListings((prev) =>
      prev.map((a) =>
        a.id === activityId ? { ...a, status: 'removed_by_admin' } : a
      )
    );
    recordAdminAuditEvent({
      actor: currentAdmin,
      action: 'unsafe_activity_removed',
      resourceType: 'activity',
      resourceId: activityId,
    });
  };

  return (
    <main className="admin-page">
      <header className="page-header">
        <Link className="back-link" href="/">← Back to overview</Link>
        <div className="page-label">Community support</div>
        <h1>Community &amp; Activities</h1>
        <p>Make shared activities safe, welcoming, and dependable for members building habits together.</p>
      </header>

      <section style={{ background: '#FFFFFF', padding: 20, borderRadius: 12 }}>
        <h2>Public &amp; reported listings</h2>
        {listings.map((item) => (
          <div
            key={item.id}
            style={{
              padding: 16,
              borderRadius: 10,
              border: '1px solid #DCE2DE',
              marginBottom: 12,
              background: item.flaggedReason ? '#FDECEC' : '#FFFFFF',
            }}
          >
            <h3>
              {item.title} ({item.category})
            </h3>
            <p>
              Organizer: {item.organizerId} • Venue: {item.venueLabel} • Status:{' '}
              <strong>{item.status}</strong>
            </p>
            {item.flaggedReason ? (
              <p style={{ color: '#D9534F' }}>⚠️ Flagged: {item.flaggedReason}</p>
            ) : null}
            {item.status !== 'removed_by_admin' ? (
              <button
                onClick={() => handleRemoveUnsafeListing(item.id)}
                style={{
                  background: '#D9534F',
                  color: '#FFF',
                  border: 'none',
                  borderRadius: 999,
                  padding: '8px 16px',
                  cursor: 'pointer',
                }}
              >
                Remove Unsafe Activity
              </button>
            ) : null}
          </div>
        ))}
      </section>
    </main>
  );
}
