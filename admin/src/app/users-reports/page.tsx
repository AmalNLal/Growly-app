// ============================================================================
// Admin Page 1 — Users & Reports Management
// Features:
// - Search user accounts
// - View submitted reports
// - Review moderation cases
// - Suspend or restrict accounts
// - Record moderation actions in audit trail
// ============================================================================

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AdminActor,
  getAdminAuditTrail,
  recordAdminAuditEvent,
} from '../../lib/adminAuth';

interface ManagedUser {
  id: string;
  displayName: string;
  email: string;
  suspended: boolean;
  discoveryEnabled: boolean;
}

interface ModerationReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reason: 'harassment' | 'spam' | 'impersonation' | 'unsafe_behavior';
  status: 'open' | 'in_review' | 'resolved' | 'dismissed';
  createdAt: string;
}

export default function UsersAndReportsAdminPage() {
  const currentAdmin: AdminActor = {
    id: 'admin-1',
    email: 'admin@growly.app',
    isAdmin: true,
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<ManagedUser[]>([
    {
      id: 'user-101',
      displayName: 'Aarav Sharma',
      email: 'aarav@example.com',
      suspended: false,
      discoveryEnabled: true,
    },
    {
      id: 'user-102',
      displayName: 'Spam Account',
      email: 'spammer@example.com',
      suspended: false,
      discoveryEnabled: true,
    },
  ]);

  const [reports, setReports] = useState<ModerationReport[]>([
    {
      id: 'rep-201',
      reporterId: 'user-101',
      reportedUserId: 'user-102',
      reason: 'spam',
      status: 'open',
      createdAt: new Date().toISOString(),
    },
  ]);

  const handleToggleSuspend = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        const nextSuspended = !u.suspended;
        recordAdminAuditEvent({
          actor: currentAdmin,
          action: nextSuspended ? 'user_suspended' : 'user_reinstated',
          resourceType: 'user',
          resourceId: userId,
        });
        return {
          ...u,
          suspended: nextSuspended,
          discoveryEnabled: nextSuspended ? false : u.discoveryEnabled,
        };
      })
    );
  };

  const handleResolveReport = (
    reportId: string,
    nextStatus: 'resolved' | 'dismissed'
  ) => {
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: nextStatus } : r))
    );
    recordAdminAuditEvent({
      actor: currentAdmin,
      action: `report_${nextStatus}`,
      resourceType: 'report',
      resourceId: reportId,
    });
  };

  const filteredUsers = users.filter(
    (u) =>
      u.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const auditLogs = getAdminAuditTrail(currentAdmin);

  return (
    <main className="admin-page">
      <header className="page-header">
        <Link className="back-link" href="/">← Back to overview</Link>
        <div className="page-label">Member support</div>
        <h1>Members &amp; Support</h1>
        <p>Protect the people building habits and respond thoughtfully when someone needs help.</p>
      </header>

      <section style={{ background: '#FFFFFF', padding: 20, borderRadius: 12, marginBottom: 24 }}>
        <div className="section-heading">
          <div>
            <h2>Search user accounts</h2>
            <span className="helper-text">Suspending an account pauses discovery and protects the community.</span>
          </div>
        </div>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name or email..."
          style={{ padding: 10, width: '100%', maxWidth: 420, borderRadius: 8, border: '1px solid #DCE2DE' }}
        />

        <table style={{ width: '100%', marginTop: 16, borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid #DCE2DE' }}>
              <th>User</th>
              <th>Email</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map((u) => (
              <tr key={u.id} style={{ borderBottom: '1px solid #E9EDEA' }}>
                <td style={{ padding: '10px 0' }}>{u.displayName}</td>
                <td>{u.email}</td>
                <td>{u.suspended ? 'Suspended' : 'Active'}</td>
                <td>
                  <button
                    onClick={() => handleToggleSuspend(u.id)}
                    style={{
                      background: u.suspended ? '#398D74' : '#D9534F',
                      color: '#FFF',
                      border: 'none',
                      borderRadius: 999,
                      padding: '6px 14px',
                      cursor: 'pointer',
                    }}
                  >
                    {u.suspended ? 'Reinstate' : 'Suspend Account'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={{ background: '#FFFFFF', padding: 20, borderRadius: 12, marginBottom: 24 }}>
        <h2>Submitted safety reports</h2>
        {reports.map((rep) => (
          <div key={rep.id} style={{ padding: 12, border: '1px solid #DCE2DE', borderRadius: 8, marginBottom: 10 }}>
            <strong>Reason: {rep.reason}</strong> • Reported User: {rep.reportedUserId} • Status: {rep.status}
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <button onClick={() => handleResolveReport(rep.id, 'resolved')}>
                Mark Resolved
              </button>
              <button onClick={() => handleResolveReport(rep.id, 'dismissed')}>
                Dismiss
              </button>
            </div>
          </div>
        ))}
      </section>

      <section style={{ background: '#FFFFFF', padding: 20, borderRadius: 12 }}>
        <h2>Recent admin actions ({auditLogs.length})</h2>
        <ul>
          {auditLogs.map((log) => (
            <li key={log.id}>
              [{log.createdAt}] {log.actorId} → <strong>{log.action}</strong> on {log.resourceType}:{log.resourceId}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
