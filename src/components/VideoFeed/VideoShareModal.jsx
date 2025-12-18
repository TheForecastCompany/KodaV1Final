import React, { useState, useEffect } from 'react';
import { FiX, FiCopy, FiLink, FiTwitter, FiFacebook, FiMail } from 'react-icons/fi';
import supabase from '../../supabase';
import './VideoShareModal.css';

export default function VideoShareModal({ videoId, isOpen, onClose, videoTitle }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    if (videoId) {
      const url = `${window.location.origin}/videofeed?video=${videoId}`;
      setVideoUrl(url);
    }
  }, [videoId]);

  useEffect(() => {
    async function getCurrentUser() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setCurrentUser(session.user);
      }
    }
    getCurrentUser();
  }, []);

  const handleCopyLink = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(videoUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      
      // Track share
      if (currentUser) {
        await supabase
          .from('video_shares')
          .insert({ video_id: videoId, user_id: currentUser.id, share_type: 'link' });
      }
    } catch (err) {
      console.error('Error copying link:', err);
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = videoUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShareToTwitter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const text = encodeURIComponent(`Check out this video: ${videoTitle || 'Video'}`);
    const url = encodeURIComponent(videoUrl);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${url}`, '_blank');
    trackShare('twitter');
  };

  const handleShareToFacebook = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const url = encodeURIComponent(videoUrl);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, '_blank');
    trackShare('facebook');
  };

  const handleShareViaEmail = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!videoUrl) {
      alert('Video URL not available. Please try again.');
      return;
    }

    const subject = `Check out this video: ${videoTitle || 'Video'}`;
    const body = `I thought you might like this video:\n\n${videoUrl}\n\nCheck it out!`;
    
    // First, try to copy email content to clipboard (most reliable)
    try {
      const emailContent = `Subject: ${subject}\n\n${body}`;
      await navigator.clipboard.writeText(emailContent);
      
      // Show confirmation
      alert('Email content copied to clipboard!\n\nYour email client should open automatically. If not, paste the content into your email.');
      
      // Also try to open mailto link
      try {
        const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoLink;
      } catch (mailtoErr) {
        console.log('Mailto link not available, but content is in clipboard');
      }
      
      // Track the share
      trackShare('email').catch(err => console.error('Error tracking email share:', err));
    } catch (clipboardErr) {
      console.error('Error copying to clipboard:', clipboardErr);
      
      // Fallback: try mailto directly
      try {
        const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        window.location.href = mailtoLink;
        trackShare('email').catch(err => console.error('Error tracking email share:', err));
      } catch (mailtoErr) {
        // Final fallback: show prompt
        const emailContent = `Subject: ${subject}\n\n${body}`;
        const result = prompt('Copy this email content:', emailContent);
        if (result !== null) {
          trackShare('email').catch(err => console.error('Error tracking email share:', err));
        }
      }
    }
  };

  const trackShare = async (shareType) => {
    if (currentUser) {
      try {
        await supabase
          .from('video_shares')
          .insert({ video_id: videoId, user_id: currentUser.id, share_type: shareType });
      } catch (err) {
        console.error('Error tracking share:', err);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="video-share-overlay" onClick={onClose}>
      <div className="video-share-modal" onClick={(e) => e.stopPropagation()}>
        <div className="video-share-header">
          <h3>Share Video</h3>
          <button className="video-share-close" onClick={onClose}>
            <FiX />
          </button>
        </div>

        <div className="video-share-content">
          <div className="video-share-option" onClick={handleCopyLink}>
            <div className="video-share-icon copy">
              {copied ? <FiLink /> : <FiCopy />}
            </div>
            <div className="video-share-text">
              <span className="video-share-label">{copied ? 'Link Copied!' : 'Copy Link'}</span>
              <span className="video-share-description">Share this video link</span>
            </div>
          </div>

          <div className="video-share-option" onClick={handleShareToTwitter}>
            <div className="video-share-icon twitter">
              <FiTwitter />
            </div>
            <div className="video-share-text">
              <span className="video-share-label">Share on Twitter</span>
              <span className="video-share-description">Post to Twitter</span>
            </div>
          </div>

          <div className="video-share-option" onClick={handleShareToFacebook}>
            <div className="video-share-icon facebook">
              <FiFacebook />
            </div>
            <div className="video-share-text">
              <span className="video-share-label">Share on Facebook</span>
              <span className="video-share-description">Post to Facebook</span>
            </div>
          </div>

          <div className="video-share-option" onClick={handleShareViaEmail}>
            <div className="video-share-icon email">
              <FiMail />
            </div>
            <div className="video-share-text">
              <span className="video-share-label">Share via Email</span>
              <span className="video-share-description">Send via email</span>
            </div>
          </div>
        </div>

        <div className="video-share-url">
          <input
            type="text"
            value={videoUrl}
            readOnly
            className="video-share-url-input"
            onClick={(e) => e.target.select()}
          />
        </div>
      </div>
    </div>
  );
}



