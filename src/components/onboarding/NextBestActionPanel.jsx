import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import supabase from "../../supabase";
import { useSession } from "../../contexts/SessionContext";
import { useOnboarding } from "../../contexts/OnboardingContext";
import { ROLE_CHECKLIST_ITEMS } from "./OnboardingConfig";
import "./NextBestActionPanel.css";

export default function NextBestActionPanel({ locationKey }) {
  const { user, userRole } = useSession();
  const { getChecklistForRole, isChecklistDismissed } = useOnboarding();
  const navigate = useNavigate();
  const [suggestion, setSuggestion] = useState(null);

  // Check if onboarding is complete (checklist dismissed)
  const onboardingComplete = userRole ? isChecklistDismissed(userRole) : false;

  useEffect(() => {
    let isMounted = true;

    async function computeSuggestion() {
      // Don't show suggestions if onboarding is complete
      if (onboardingComplete) {
        if (isMounted) setSuggestion(null);
        return;
      }

      if (!user || !userRole) {
        if (isMounted) setSuggestion(null);
        return;
      }

      // Start with checklist-based suggestion
      const baseItems = ROLE_CHECKLIST_ITEMS[userRole] || [];
      const items = getChecklistForRole(userRole, baseItems);
      const firstIncomplete = items.find((item) => !item.completed);

      // Optionally, augment with a couple of simple heuristics from profile data
      let profileHint = null;
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select(
            "name, bio, profile_picture_url, spotify_url, soundcloud_url, youtube_url, favorite_genres, venue_name"
          )
          .eq("id", user.id)
          .maybeSingle();

        if (profile) {
          if (!profile.name || !profile.profile_picture_url) {
            profileHint = {
              title: "Complete your profile",
              body: "Add your name and a profile photo so people know who they’re talking to.",
              targetPath: "/settings",
            };
          } else if (
            userRole === "musician" &&
            !profile.spotify_url &&
            !profile.soundcloud_url &&
            !profile.youtube_url
          ) {
            profileHint = {
              title: "Add a demo link",
              body: "Connect Spotify, SoundCloud, or YouTube so venues can listen before they book.",
              targetPath: "/settings",
            };
          } else if (userRole === "fan" && !profile.favorite_genres?.length) {
            profileHint = {
              title: "Set your favorite genres",
              body: "Tell us what you like so we can surface better gigs for you.",
              targetPath: "/settings",
            };
          } else if (userRole === "venue" && !profile.venue_name) {
            profileHint = {
              title: "Finish your venue profile",
              body: "Add your venue details so musicians know where they’ll be playing.",
              targetPath: "/venue/profile",
            };
          }
        }
      } catch {
        // Ignore heuristic errors
      }

      const chosen =
        profileHint ||
        (firstIncomplete && {
          title: firstIncomplete.label,
          body: firstIncomplete.description,
          targetPath: firstIncomplete.targetPath,
        });

      if (isMounted) {
        setSuggestion(chosen);
      }
    }

    computeSuggestion();

    return () => {
      isMounted = false;
    };
  }, [getChecklistForRole, user, userRole, locationKey, onboardingComplete]);

  // Don't show if onboarding is complete or no suggestion
  if (onboardingComplete || !suggestion) return null;

  return (
    <div className="next-best-action-panel">
      <div className="next-best-action-header">
        <span className="next-best-action-label">Suggested next step</span>
      </div>
      <h3 className="next-best-action-title">{suggestion.title}</h3>
      {suggestion.body && (
        <p className="next-best-action-body">{suggestion.body}</p>
      )}
      {suggestion.targetPath && (
        <button
          type="button"
          className="next-best-action-button"
          onClick={() => navigate(suggestion.targetPath)}
        >
          Go there →
        </button>
      )}
    </div>
  );
}



