import React, { useState } from "react";                      // ADD useState import
import { Routes, Route, Navigate } from "react-router-dom";
import { useSession } from "../contexts/SessionContext";       // ADD this import
import Navbar from "../components/navbar";
import InternalFooterBar from "../components/footer/InternalFooterBar";
import UserNotificationsProvider from "../contexts/UserNotificationsProvider";
import ContentPopup from "../components/ContentPopup";

// User pages
import Home from "../components/Home";
import VideoFeed from "../components/VideoFeed/VideoFeed";
import Settings from "../components/Settings";
import VenueSearchResults from "../components/search/VenueSearchResults";
import FanProfileDetail from "../components/profileview/FanProfileDetail";
import VenueProfileDetail from "../components/profileview/VenueProfileDetail";
import MusicianProfileDetail from "../components/profileview/MusicianProfileDetail";
import GigList from "../components/GigList";
import FanSearchResults from "../components/search/FanSearchResults";
import MusicianSearchResults from "../components/search/MusicianSearchResults";
import GigSearchResults from "../components/search/GigSearchResults";
import Calendar from "../components/calendar/Calendar";
import VenueApplications from "../components/GigApplications/VenueApplications";
import MusicianApplications from "../components/GigApplications/MusicianApplications";
import UniversalSearch from "../components/search/UniversalSearch";
import MessagesPage from "../components/messages/MessagesPage";
import Notifications from "../components/Notifications";
import GigCard from "../components/gigs/GigCard/GigCard";
import EditGig from "../components/EditGig";
import Following from "../components/profile/Follow/FollowingPage";
import Followers from "../components/profile/Follow/FollowersPage";
import Terms from "../components/footer/Terms";
import About from "../components/footer/About";
import PrivacyPolicy from "../components/footer/PrivacyPolicy";
import Help from "../components/footer/Help";
import Contact from "../components/footer/Contact";
import Marketplace from "../components/marketplace/Marketplace";
import CreateListing from "../components/marketplace/CreateListing";
import ListingDetail from "../components/marketplace/ListingDetail";
import MyListings from "../components/marketplace/MyListings";
import ProfileContainer from "../components/profile/ProfileContainer";

export default function UserLayout() {
    const { user, userRole, handleLogout } = useSession();
    const [activeTab, setActiveTab] = useState("home");
  
    return (
      <UserNotificationsProvider>
        <Navbar
          userRole={userRole}
          onLogout={handleLogout}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          user={user}
        />
        <div className="tab-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/videofeed" element={<VideoFeed />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/universalsearch" element={<UniversalSearch />} />
            <Route path="/fan/:id" element={<FanProfileDetail />} />
            <Route path="/musician/:id" element={<MusicianProfileDetail />} />
            <Route path="/venue/:id" element={<VenueProfileDetail />} />
            <Route path="/search/fans" element={<FanSearchResults />} />
            <Route path="/search/musicians" element={<MusicianSearchResults />} />
            <Route path="/search/venues" element={<VenueSearchResults />} />
            <Route
              path="/search/gigs"
              element={<GigSearchResults query={new URLSearchParams(window.location.search).get("q") || ""} />}
            />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/messages/:conversationId" element={<MessagesPage />} />
            <Route path="/notifications" element={<Notifications userId={user?.id} />} />
            <Route path="/gigs/:id" element={<GigCard />} />
            <Route path="/edit-gig/:id" element={<EditGig />} />
            <Route path="/profile" element={<ProfileContainer />} />
            <Route path="/profile/analytics" element={<ProfileContainer />} />
            <Route path="/profile/receipts" element={<ProfileContainer />} />
            <Route path="/profile/following" element={<Following />} />
            <Route path="/profile/followers" element={<Followers />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/marketplace/create" element={<CreateListing />} />
            <Route path="/marketplace/:id" element={<ListingDetail />} />
            <Route path="/marketplace/edit/:id" element={<CreateListing />} />
            <Route path="/marketplace/my-listings" element={<MyListings />} />
            {/* Footer pages - accessible while logged in */}
            <Route path="/terms" element={<Terms />} />
            <Route path="/about" element={<About />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/help" element={<Help />} />
            <Route path="/contact" element={<Contact />} />
            {userRole === "venue" && (
              <>
                <Route path="/venue/applications" element={<VenueApplications />} />
              </>
            )}
            {userRole === "musician" && (
              <>
                <Route path="/musician/applications" element={<MusicianApplications userId={user.id} />} />
                <Route path="/musician/gigs" element={<GigList items={[]} />} />
              </>
            )}
            {userRole === "fan" && (
              <>
                <Route path="/fan/gigs" element={<GigList items={[]} />} />
              </>
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <InternalFooterBar />
        <ContentPopup />
      </UserNotificationsProvider>
    );
  }
  
