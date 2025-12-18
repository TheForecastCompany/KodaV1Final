import React, { createContext, useContext, useCallback, useEffect, useMemo, useState, useRef } from "react";
import { useSession } from "./SessionContext";
import supabase from "../supabase";

const OnboardingContext = createContext();

const defaultState = {
  // pageKey → boolean
  seenTours: {},
  // roleKey → { checklistKey: { completed: boolean } }
  checklist: {},
  // roleKey → boolean (whether completion screen has been dismissed)
  checklistDismissed: {},
};

export function OnboardingProvider({ children }) {
  const { user, userRole } = useSession();
  const [state, setState] = useState(defaultState);
  const [loading, setLoading] = useState(true);
  const isInitialLoad = useRef(true);
  const saveTimeoutRef = useRef(null);

  // Load from database whenever user changes
  useEffect(() => {
    async function loadOnboardingData() {
      if (!user?.id) {
        setState(defaultState);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('user_onboarding')
          .select('seen_tours, checklist_progress, checklist_dismissed')
          .eq('user_id', user.id)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') { // PGRST116 is "not found"
          console.error('Error loading onboarding data:', error);
          setState(defaultState);
        } else if (data) {
          setState({
            seenTours: data.seen_tours || {},
            checklist: data.checklist_progress || {},
            checklistDismissed: data.checklist_dismissed || {},
          });
        } else {
          // No record exists, create one with defaults
          const { error: insertError } = await supabase
            .from('user_onboarding')
            .insert([{
              user_id: user.id,
              seen_tours: {},
              checklist_progress: {},
              checklist_dismissed: {},
            }]);

          if (insertError) {
            console.error('Error creating onboarding record:', insertError);
          }
          setState(defaultState);
        }
      } catch (err) {
        console.error('Error in loadOnboardingData:', err);
        setState(defaultState);
      } finally {
        setLoading(false);
        isInitialLoad.current = false;
      }
    }

    loadOnboardingData();
  }, [user?.id]);

  // Persist to database (debounced)
  useEffect(() => {
    // Skip save on initial load
    if (isInitialLoad.current || !user?.id || loading) {
      return;
    }

    // Clear existing timeout
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Debounce saves to avoid excessive database writes
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const { error } = await supabase
          .from('user_onboarding')
          .upsert({
            user_id: user.id,
            seen_tours: state.seenTours,
            checklist_progress: state.checklist,
            checklist_dismissed: state.checklistDismissed,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'user_id'
          });

        if (error) {
          console.error('Error saving onboarding data:', error);
        }
      } catch (err) {
        console.error('Error in saveOnboardingData:', err);
      }
    }, 500); // 500ms debounce

    // Cleanup timeout on unmount
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [state, user?.id, loading]);

  const markTourSeen = useCallback((pageKey) => {
    setState((prev) => ({
      ...prev,
      seenTours: { ...prev.seenTours, [pageKey]: true },
    }));
  }, []);

  const toggleChecklistItem = useCallback((roleKey, itemKey) => {
    setState((prev) => {
      const prevRole = prev.checklist[roleKey] || {};
      const prevItem = prevRole[itemKey] || { completed: false };
      return {
        ...prev,
        checklist: {
          ...prev.checklist,
          [roleKey]: {
            ...prevRole,
            [itemKey]: { completed: !prevItem.completed },
          },
        },
      };
    });
  }, []);

  const getChecklistForRole = useCallback((roleKey, configItems) => {
    const roleState = state.checklist[roleKey] || {};
    return configItems.map((item) => ({
      ...item,
      completed: roleState[item.key]?.completed || false,
    }));
  }, [state.checklist]);

  const dismissChecklist = useCallback((roleKey) => {
    setState((prev) => ({
      ...prev,
      checklistDismissed: {
        ...prev.checklistDismissed,
        [roleKey]: true,
      },
    }));
  }, []);

  const isChecklistDismissed = useCallback((roleKey) => {
    return state.checklistDismissed[roleKey] || false;
  }, [state.checklistDismissed]);

  const value = useMemo(
    () => ({
      userRole,
      seenTours: state.seenTours,
      markTourSeen,
      toggleChecklistItem,
      getChecklistForRole,
      dismissChecklist,
      isChecklistDismissed,
    }),
    [state.seenTours, userRole, markTourSeen, toggleChecklistItem, getChecklistForRole, dismissChecklist, isChecklistDismissed]
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  return useContext(OnboardingContext);
}


