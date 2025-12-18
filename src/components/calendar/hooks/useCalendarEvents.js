import { useState, useEffect, useCallback } from 'react';
import { addMinutes, areIntervalsOverlapping } from 'date-fns';
import supabase from '../../../supabase';
import { useDateTimeFormat } from '../../../utils/dateTimeFormat';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useSession } from '../../../contexts/SessionContext';
import { t } from '../../../utils/translations';

export function useCalendarEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [availabilityBlocks, setAvailabilityBlocks] = useState([]);
  const { user, userRole } = useSession();
  const { language } = useLanguage();
  const { formatTime } = useDateTimeFormat();

  const fetchCalendarEvents = useCallback(async () => {
    try {
      setLoading(true);
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      const authedUser = session?.user || user;
      if (!authedUser) {
        console.log('No user session found');
        setLoading(false);
        return;
      }

      // Fetch gigs based on user role
      const gigEvents = await fetchGigEvents(authedUser, userRole);
      
      // Fetch availability blocks
      const { data: availabilityData, error: availabilityError } = await supabase
        .from('availabilities')
        .select('id, start_time, end_time, type')
        .eq('user_id', authedUser.id);

      if (availabilityError) {
        console.error('Error loading availability:', availabilityError.message);
      }

      const availabilityEvents = formatAvailabilityEvents(availabilityData || [], formatTime, language);
      setAvailabilityBlocks(availabilityData || []);

      // Filter and enhance gigs based on availability
      const filteredGigEvents = filterGigsByAvailability(
        gigEvents,
        availabilityData || [],
        userRole,
        formatTime
      );

      setEvents([...filteredGigEvents, ...availabilityEvents]);
    } catch (err) {
      console.error('Error loading calendar events:', err.message);
    } finally {
      setLoading(false);
    }
  }, [user, userRole, formatTime, language]);

  useEffect(() => {
    fetchCalendarEvents();
  }, [fetchCalendarEvents]);

  return {
    events,
    loading,
    availabilityBlocks,
    refetch: fetchCalendarEvents,
  };
}

async function fetchGigEvents(authedUser, userRole) {
  let gigsQuery;
  let isVenueOwner = false;

  if (userRole === 'venue') {
    const { data: venueData, error: venueError } = await supabase
      .from('venues')
      .select('id')
      .eq('owner_id', authedUser.id)
      .maybeSingle();

    if (venueError) throw venueError;

    if (venueData) {
      isVenueOwner = true;
      gigsQuery = supabase
        .from('gigs')
        .select(`
          id,
          title,
          datetime,
          duration,
          applications (id)
        `)
        .eq('venue_id', venueData.id);
    }
  }

  if (!gigsQuery && userRole === 'fan') {
    gigsQuery = supabase
      .from('attendances')
      .select(`gig_id, gigs (id, title, datetime, duration)`)  
      .eq('fan_id', authedUser.id);
  }

  if (!gigsQuery && (userRole === 'musician' || userRole === 'artist')) {
    gigsQuery = supabase
      .from('applications')
      .select(`
        gig_id,
        status,
        gigs (
          id,
          title,
          datetime,
          duration
        )
      `)
      .eq('musician_id', authedUser.id)
      .in('status', ['accepted', 'confirmed', 'offered', 'pending']);
  }

  if (!gigsQuery) {
    gigsQuery = supabase
      .from('attendances')
      .select(`gig_id, gigs (id, title, datetime, duration)`)  
      .eq('fan_id', authedUser.id);
  }

  const { data: gigsData, error: gigsError } = await gigsQuery;
  if (gigsError) throw gigsError;

  return formatGigEvents(gigsData, isVenueOwner, userRole);
}

function formatGigEvents(gigsData, isVenueOwner, userRole) {
  let processedGigs;
  
  if (isVenueOwner) {
    processedGigs = gigsData;
  } else if (userRole === 'musician' || userRole === 'artist') {
    processedGigs = gigsData
      .map(a => ({
        ...a.gigs,
        applicationStatus: a.status,
      }))
      .filter(gig => gig !== null && gig.id);
  } else {
    processedGigs = gigsData
      .map(a => a.gigs)
      .filter(gig => gig !== null);
  }

  return processedGigs.map((gig) => {
    if (!gig || !gig.datetime) return null;
    const start = new Date(gig.datetime);
    if (isNaN(start.getTime())) return null;

    const durationInMinutes = parseInt(gig.duration) || 60;
    const end = addMinutes(start, durationInMinutes);

    return {
      id: gig.id,
      title: gig.title,
      start,
      end,
      originalTitle: gig.title,
      applicationStatus: gig.applicationStatus,
      hasApplications: gig.applications?.length > 0,
      isVenueOwner,
    };
  }).filter(Boolean);
}

function formatAvailabilityEvents(availabilityData, formatTime, language) {
  return availabilityData
    .map((slot) => {
      const start = new Date(slot.start_time);
      const end = new Date(slot.end_time);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;

      const startTimeStr = formatTime(start);
      const endTimeStr = formatTime(end);
      const baseTitle = slot.type === 'blocked'
        ? t(language, 'calendar.blocked')
        : t(language, 'calendar.available');

      return {
        id: `availability-${slot.id}`,
        title: `${baseTitle} (${startTimeStr} - ${endTimeStr})`,
        start,
        end,
        status: slot.type === 'blocked' ? 'blocked' : 'available',
        isAvailability: true,
        rawType: slot.type,
      };
    })
    .filter(Boolean);
}

function filterGigsByAvailability(gigEvents, availabilityData, userRole, formatTime) {
  if (!(userRole === 'musician' || userRole === 'artist' || userRole === 'fan') || !availabilityData?.length) {
    return gigEvents.map(gig => formatGigEventTitle(gig, formatTime));
  }

  const blockedSlots = availabilityData.filter(slot => slot.type === 'blocked');
  const availableSlots = availabilityData.filter(slot => slot.type === 'available');

  return gigEvents
    .map((gigEvent) => {
      const gigStart = gigEvent.start;
      const gigEnd = gigEvent.end;

      // Check if gig overlaps with any blocked slot
      const isInBlockedZone = blockedSlots.some(slot => {
        const blockStart = new Date(slot.start_time);
        const blockEnd = new Date(slot.end_time);
        return areIntervalsOverlapping(
          { start: gigStart, end: gigEnd },
          { start: blockStart, end: blockEnd },
          { inclusive: true }
        );
      });

      if (isInBlockedZone) {
        return null;
      }

      // Check if gig is in an available zone
      const isInAvailableZone = availableSlots.some(slot => {
        const availStart = new Date(slot.start_time);
        const availEnd = new Date(slot.end_time);
        return areIntervalsOverlapping(
          { start: gigStart, end: gigEnd },
          { start: availStart, end: availEnd },
          { inclusive: true }
        );
      });

      return {
        ...gigEvent,
        inAvailableZone: isInAvailableZone,
      };
    })
    .filter(Boolean)
    .map(gig => formatGigEventTitle(gig, formatTime));
}

function formatGigEventTitle(gigEvent, formatTime) {
  const timeStr = formatTime(gigEvent.start);
  const endTimeStr = formatTime(gigEvent.end);
  
  let status;
  if (gigEvent.isVenueOwner) {
    status = gigEvent.hasApplications ? 'booked' : 'open';
  } else if (gigEvent.applicationStatus === 'pending') {
    status = 'pending';
  } else if (gigEvent.applicationStatus) {
    status = 'accepted';
  } else {
    status = 'attending';
  }

  return {
    ...gigEvent,
    title: `${gigEvent.originalTitle} (${timeStr} - ${endTimeStr})`,
    status,
  };
}

