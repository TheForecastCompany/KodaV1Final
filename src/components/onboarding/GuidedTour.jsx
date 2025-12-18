import React, { useEffect, useState } from "react";
import { useOnboarding } from "../../contexts/OnboardingContext";
import { PAGE_TOUR_STEPS } from "./OnboardingConfig";
import "./GuidedTour.css";

export default function GuidedTour({ pageKey }) {
  const { seenTours, markTourSeen, userRole, isChecklistDismissed } = useOnboarding();
  const [isOpen, setIsOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const steps = PAGE_TOUR_STEPS[pageKey] || [];
  
  // Check if onboarding is complete (checklist dismissed)
  const onboardingComplete = userRole ? isChecklistDismissed(userRole) : false;

  // Auto-open on first visit if not seen AND onboarding is not complete
  useEffect(() => {
    if (steps.length === 0) return;
    if (onboardingComplete) return; // Don't show if onboarding is complete
    if (!seenTours[pageKey]) {
      setIsOpen(true);
      setStepIndex(0);
    }
  }, [pageKey, seenTours, steps.length, onboardingComplete]);

  // Don't show if onboarding is complete or if already seen
  if (onboardingComplete || !isOpen || steps.length === 0) return null;

  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  const handleSkip = () => {
    setIsOpen(false);
    markTourSeen(pageKey);
  };

  const handleNext = () => {
    if (isLast) {
      handleSkip();
    } else {
      setStepIndex((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  return (
    <div className="guided-tour-overlay">
      <div className="guided-tour-modal">
        <div className="guided-tour-header">
          <div className="guided-tour-header-left">
            <span className="guided-tour-pill">Product tour</span>
            <h2 className="guided-tour-title">{step.title}</h2>
            <span className="guided-tour-step">
              Step {stepIndex + 1} of {steps.length}
            </span>
          </div>
          <button
            type="button"
            className="guided-tour-close"
            onClick={handleSkip}
            aria-label="Close tour"
          >
            ×
          </button>
        </div>
        <p className="guided-tour-body">{step.body}</p>

        <div className="guided-tour-footer">
          <div className="guided-tour-dots">
            {steps.map((s, idx) => (
              <span
                key={s.key}
                className={`guided-tour-dot ${idx === stepIndex ? "active" : ""}`}
              />
            ))}
          </div>
          <div className="guided-tour-actions">
            <button
              type="button"
              className="guided-tour-back"
              onClick={handleBack}
              disabled={stepIndex === 0}
            >
              Back
            </button>
            <button
              type="button"
              className="guided-tour-next"
              onClick={handleNext}
            >
              {isLast ? "Done" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


