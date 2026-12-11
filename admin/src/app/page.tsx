'use client';

import { useState } from 'react';
import Link from 'next/link';

const adminSections = [
  {
    href: '/users-reports',
    title: 'Members & Support',
    description: 'Help members stay safe, supported, and able to keep their habit going.',
  },
  {
    href: '/activities',
    title: 'Community & Activities',
    description: 'Keep shared activities welcoming so accountability feels safe and useful.',
  },
  {
    href: '/rewards-partners',
    title: 'Motivation & Rewards',
    description: 'Create thoughtful rewards that celebrate consistency without pressure.',
  },
];

export default function AdminDashboardPage() {
  const [startingChoice, setStartingChoice] = useState<'habit' | 'explore' | null>(null);
  const [habitName, setHabitName] = useState('');
  const [frequency, setFrequency] = useState('3');
  const [duration, setDuration] = useState('10');
  const [habitCreated, setHabitCreated] = useState(false);

  const handleStartChoice = (choice: 'habit' | 'explore') => {
    setStartingChoice(choice);
    setHabitCreated(false);
  };

  return (
    <main className="dashboard-main">
      <div className="dashboard-intro">
        <div className="eyebrow">Growly</div>
        <h1>What would you like to build?</h1>
        <p>Start with one small thing you want to keep doing. Growly helps you turn intention into a habit that lasts.</p>
      </div>

      <section className="start-grid" aria-label="Choose how to start">
        <button
          className={`start-card start-card-primary ${startingChoice === 'habit' ? 'start-card-selected' : ''}`}
          onClick={() => handleStartChoice('habit')}
          type="button"
        >
          <div className="card-icon" aria-hidden="true">🌱</div>
          <h2>Build a habit</h2>
          <p>Turn something you care about into a simple daily rhythm.</p>
          <span className="card-arrow" aria-hidden="true">→</span>
        </button>
        <button
          className={`start-card ${startingChoice === 'explore' ? 'start-card-selected' : ''}`}
          onClick={() => handleStartChoice('explore')}
          type="button"
        >
          <div className="card-icon" aria-hidden="true">✨</div>
          <h2>I&apos;m just exploring</h2>
          <p>Look around first and decide when you&apos;re ready.</p>
          <span className="card-arrow" aria-hidden="true">→</span>
        </button>
      </section>

      {startingChoice ? (
        <section className="choice-feedback" aria-live="polite">
          <div className="card-icon" aria-hidden="true">
            {startingChoice === 'habit' ? '🌱' : '✨'}
          </div>
          {startingChoice === 'habit' ? (
            <div className="habit-setup">
              {!habitCreated ? (
                <>
                  <h2>Let&apos;s build your first habit</h2>
                  <p>What is one small thing you want to keep doing?</p>
                  <label className="web-label" htmlFor="habit-name">Your habit</label>
                  <input
                    id="habit-name"
                    value={habitName}
                    onChange={(event) => setHabitName(event.target.value)}
                    placeholder="e.g. Read before bed"
                    className="web-input"
                  />
                  <div className="setup-options">
                    <label className="web-label" htmlFor="habit-frequency">Days per week</label>
                    <select id="habit-frequency" value={frequency} onChange={(event) => setFrequency(event.target.value)} className="web-input">
                      <option value="2">2 days</option>
                      <option value="3">3 days</option>
                      <option value="4">4 days</option>
                      <option value="5">5 days</option>
                    </select>
                    <label className="web-label" htmlFor="habit-duration">Time per session</label>
                    <select id="habit-duration" value={duration} onChange={(event) => setDuration(event.target.value)} className="web-input">
                      <option value="5">5 minutes</option>
                      <option value="10">10 minutes</option>
                      <option value="15">15 minutes</option>
                      <option value="20">20 minutes</option>
                    </select>
                  </div>
                  <button
                    className="setup-button"
                    disabled={!habitName.trim()}
                    onClick={() => setHabitCreated(true)}
                    type="button"
                  >
                    Create my small plan
                  </button>
                </>
              ) : (
                <>
                  <div className="success-badge">✓ Plan ready</div>
                  <h2>Your first action is ready.</h2>
                  <p>
                    {habitName.trim()} · {duration} minutes · {frequency} days a week
                  </p>
                  <div className="first-action">
                    <span className="eyebrow">Today</span>
                    <strong>{habitName.trim()}</strong>
                    <span>{duration} minutes is enough to begin.</span>
                  </div>
                  <button className="setup-button" onClick={() => setHabitCreated(false)} type="button">
                    Adjust my plan
                  </button>
                </>
              )}
            </div>
          ) : (
            <div>
              <h2>Take your time exploring</h2>
              <p>You can look around first and choose a habit whenever you are ready.</p>
              <span className="helper-text">Today · Circle · Discover · You</span>
            </div>
          )}
        </section>
      ) : null}

      <section className="admin-entry" aria-label="Admin workspace">
        <div>
          <div className="eyebrow">For the Growly team</div>
          <h2>Support the habit community</h2>
          <p>Manage members, community activities, and positive rewards from the admin workspace.</p>
        </div>
        <div className="admin-links">
          {adminSections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="admin-link"
          >
            {section.title}
          </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
