import React, { useState, useEffect } from "react";
import { useOnboarding } from "../../contexts/OnboardingContext";
import { ROLE_CHECKLIST_ITEMS } from "./OnboardingConfig";
import { createNotification } from "../../utils/notifications";
import { useSession } from "../../contexts/SessionContext";
import appLogo from "../../icons/app_logo-removed.png";
import "./RoleChecklist.css";

export default function RoleChecklist({ compact = false }) {
  const { userRole, toggleChecklistItem, getChecklistForRole, dismissChecklist, isChecklistDismissed } = useOnboarding();
  const { user } = useSession();
  const [showCompletion, setShowCompletion] = useState(false);

  // Get config items and compute derived values (before early returns)
  const configItems = userRole ? ROLE_CHECKLIST_ITEMS[userRole] : null;
  const items = configItems ? getChecklistForRole(userRole, configItems) : [];
  const completedCount = items.filter((i) => i.completed).length;
  const allCompleted = items.length > 0 && items.every((i) => i.completed);
  const dismissed = userRole ? isChecklistDismissed(userRole) : false;

  // Show completion screen when all items are completed
  useEffect(() => {
    if (allCompleted && !dismissed) {
      setShowCompletion(true);
    }
  }, [allCompleted, dismissed]);

  // Early returns after all hooks
  if (!userRole) return null;
  if (!configItems || configItems.length === 0) return null;
  if (dismissed) return null; // Hide the entire checklist if dismissed

  // Handle toggle - allow checking items regardless of actual completion
  const handleToggle = async (item) => {
    const wasCompleted = item.completed;
    toggleChecklistItem(userRole, item.key);

    // Notify when a step is newly completed
    if (!wasCompleted && user?.id) {
      await createNotification({
        userId: user.id,
        type: "onboarding_step_completed",
        content: `You completed: ${item.label}`,
        relatedId: item.key,
        actionUrl: null,
        priority: "low",
        metadata: { role: userRole },
      });

      const afterItems = getChecklistForRole(userRole, configItems);
      const allDone = afterItems.every((i) => i.completed);
      if (allDone) {
        await createNotification({
          userId: user.id,
          type: "onboarding_completed",
          content: "You've finished your getting started checklist. Nice work.",
          relatedId: null,
          actionUrl: "/",
          priority: "normal",
          metadata: { role: userRole },
        });
      }
    }
  };

  // Completion screen
  if (showCompletion && allCompleted) {
    return (
      <div className={`role-checklist ${compact ? "role-checklist--compact" : ""}`}>
        <div className="role-checklist-completion">
          <div className="completion-logo-container">
            <img src={appLogo} alt="Koda" className="completion-logo" />
          </div>
          <h2 className="completion-title">Welcome to Koda!</h2>
          <p className="completion-message">
            You've completed your getting started checklist. You're all set to explore everything Koda has to offer.
          </p>
          <button
            className="completion-dismiss-btn"
            onClick={() => {
              setShowCompletion(false);
              dismissChecklist(userRole);
            }}
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`role-checklist ${compact ? "role-checklist--compact" : ""}`}>
      <div className="role-checklist-header">
        <h3>Getting Started</h3>
        <span className="role-checklist-progress">
          {completedCount}/{items.length} done
        </span>
      </div>
      <ul className="role-checklist-list">
        {items.map((item) => (
          <li
            key={item.key}
            className={`role-checklist-item ${item.completed ? "completed" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleToggle(item);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleToggle(item);
              }
            }}
            tabIndex={0}
            role="button"
            aria-label={item.completed ? `Uncheck ${item.label}` : `Check ${item.label}`}
          >
            <span className="role-checklist-checkbox">
              {item.completed ? "✓" : ""}
            </span>
            <div className="role-checklist-text">
              <div className="role-checklist-title">{item.label}</div>
              {!compact && item.description && (
                <div className="role-checklist-description">{item.description}</div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}


