import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import supabase from '../../supabase';
import { useLanguage } from '../../contexts/LanguageContext';
import { t } from '../../utils/translations';
import './CreateListing.css';

export default function CreateListing() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;
  const [currentUser, setCurrentUser] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  // eslint-disable-next-line no-unused-vars
  const [uploadProgress, setUploadProgress] = useState({});
  const [formData, setFormData] = useState({
    category_id: '',
    title: '',
    description: '',
    price: '',
    currency: 'USD',
    listing_type: 'sell',
    condition: '',
    location: '',
    latitude: '',
    longitude: '',
    images: [],
    tags: [],
    specifications: {},
    availability: {},
    shipping_info: {},
    pickup_available: false,
    delivery_available: false,
    expires_at: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        navigate('/');
        return;
      }
      setCurrentUser(user);

      const { data: cats } = await supabase
        .from('marketplace_categories')
        .select('*')
        .eq('is_active', true)
        .order('sort_order');

      if (cats) setCategories(cats);

      // If editing, load existing listing
      if (isEditing) {
        const { data: listing, error } = await supabase
          .from('marketplace_listings')
          .select('*')
          .eq('id', id)
          .eq('seller_id', user.id)
          .single();

        if (error || !listing) {
          alert(t(language, 'marketplace.listingNotFound'));
          navigate('/marketplace');
          return;
        }

        setFormData({
          category_id: listing.category_id || '',
          title: listing.title || '',
          description: listing.description || '',
          price: listing.price?.toString() || '',
          currency: listing.currency || 'USD',
          listing_type: listing.listing_type || 'sell',
          condition: listing.condition || '',
          location: listing.location || '',
          latitude: listing.latitude?.toString() || '',
          longitude: listing.longitude?.toString() || '',
          images: listing.images || [],
          tags: listing.tags || [],
          specifications: listing.specifications || {},
          availability: listing.availability || {},
          shipping_info: listing.shipping_info || {},
          pickup_available: listing.pickup_available || false,
          delivery_available: listing.delivery_available || false,
          expires_at: listing.expires_at ? new Date(listing.expires_at).toISOString().slice(0, 16) : ''
        });
      }
    }
    fetchData();
  }, [navigate, id, isEditing, language]);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  }

  async function handleImageUpload(e) {
    const files = Array.from(e.target.files);
    if (files.length === 0 || !currentUser) return;

    setUploadingImages(true);
    const uploadedUrls = [];
    const tempPreviewUrls = [];

    try {
      // Create temporary preview URLs for immediate display
      files.forEach(file => {
        tempPreviewUrls.push(URL.createObjectURL(file));
      });

      // Add temporary previews to form data immediately
      setFormData(prev => ({
        ...prev,
        images: [...prev.images, ...tempPreviewUrls]
      }));

      // Upload each file to Supabase Storage
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        // Validate file type
        if (!file.type.startsWith('image/')) {
          throw new Error(`${file.name} is not an image file`);
        }

        // Validate file size (10MB limit)
        if (file.size > 10 * 1024 * 1024) {
          throw new Error(`${file.name} is too large. Maximum size is 10MB`);
        }

        // Generate unique filename
        const timestamp = Date.now();
        const fileExt = file.name.split('.').pop();
        const fileName = `${timestamp}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        // For new listings, use a temporary folder. For editing, use the listing ID
        const folderPath = isEditing && id 
          ? `${currentUser.id}/${id}/${fileName}`
          : `${currentUser.id}/temp/${fileName}`;

        setUploadProgress(prev => ({
          ...prev,
          [fileName]: { uploading: true, progress: 0 }
        }));

        // Upload to Supabase Storage
        const { error: uploadError } = await supabase.storage
          .from('marketplace-images')
          .upload(folderPath, file, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          // Clean up temporary preview
          URL.revokeObjectURL(tempPreviewUrls[i]);
          throw new Error(`Failed to upload ${file.name}: ${uploadError.message}`);
        }

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('marketplace-images')
          .getPublicUrl(folderPath);

        uploadedUrls.push(publicUrl);

        setUploadProgress(prev => ({
          ...prev,
          [fileName]: { uploading: false, progress: 100 }
        }));
      }

      // Replace temporary preview URLs with actual storage URLs
      setFormData(prev => {
        const newImages = [...prev.images];
        // Remove the temporary preview URLs we just added
        const imagesWithoutTemp = newImages.slice(0, -files.length);
        // Add the actual uploaded URLs
        return {
          ...prev,
          images: [...imagesWithoutTemp, ...uploadedUrls]
        };
      });

      // Clean up temporary preview URLs
      tempPreviewUrls.forEach(url => URL.revokeObjectURL(url));

    } catch (err) {
      console.error('Error uploading images:', err);
      setErrors(prev => ({
        ...prev,
        images: err.message || t(language, 'marketplace.imageUploadFailed')
      }));

      // Remove temporary preview URLs on error
      tempPreviewUrls.forEach(url => URL.revokeObjectURL(url));
      
      // Remove any temporary previews that were added
      setFormData(prev => ({
        ...prev,
        images: prev.images.slice(0, -files.length)
      }));
    } finally {
      setUploadingImages(false);
      setUploadProgress({});
      // Reset file input
      e.target.value = '';
    }
  }

  async function removeImage(index) {
    const imageUrl = formData.images[index];
    
    // Check if this is a Supabase Storage URL (not a temporary preview)
    const isStorageUrl = imageUrl && (
      imageUrl.includes('supabase.co/storage') || 
      imageUrl.includes('supabase.co/storage/v1/object/public/marketplace-images')
    );

    // If it's a storage URL, delete the file from storage
    if (isStorageUrl) {
      try {
        // Extract the file path from the URL
        // URL format: https://{project}.supabase.co/storage/v1/object/public/marketplace-images/{path}
        const urlParts = imageUrl.split('/marketplace-images/');
        if (urlParts.length > 1) {
          const filePath = urlParts[1];
          
          const { error: deleteError } = await supabase.storage
            .from('marketplace-images')
            .remove([filePath]);

          if (deleteError) {
            console.error('Error deleting image from storage:', deleteError);
            // Still remove from UI even if storage delete fails
          }
        }
      } catch (err) {
        console.error('Error removing image:', err);
        // Continue to remove from UI even if storage delete fails
      }
    } else if (imageUrl && imageUrl.startsWith('blob:')) {
      // Clean up blob URL if it's a temporary preview
      URL.revokeObjectURL(imageUrl);
    }

    // Remove from form data
    setFormData(prev => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index)
    }));
  }

  function handleTagsChange(e) {
    const tags = e.target.value.split(',').map(t => t.trim()).filter(t => t);
    setFormData(prev => ({ ...prev, tags }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrors({});

    // Validation
    const newErrors = {};
    if (!formData.category_id) newErrors.category_id = t(language, 'marketplace.categoryRequired');
    if (!formData.title.trim()) newErrors.title = t(language, 'marketplace.titleRequired');
    if (!formData.description.trim()) newErrors.description = t(language, 'marketplace.descriptionRequired');
    if (!formData.price || parseFloat(formData.price) <= 0) newErrors.price = t(language, 'marketplace.priceRequired');
    if (!formData.listing_type) newErrors.listing_type = t(language, 'marketplace.listingTypeRequired');
    if (formData.listing_type === 'sell' && !formData.condition) {
      newErrors.condition = t(language, 'marketplace.conditionRequired');
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setLoading(false);
      return;
    }

    try {
      // For new listings, move temporary images to the listing folder
      let finalImages = formData.images;
      
      if (!isEditing) {
        // We'll move images after creating the listing (since we need the listing ID)
        // For now, keep them as-is
        finalImages = formData.images;
      } else {
        // For editing, move any temp images to the listing folder
        const imagesToMove = [];
        const movedImages = [];

        for (let i = 0; i < formData.images.length; i++) {
          const imageUrl = formData.images[i];
          
          // Check if this is a temp image (in temp folder)
          if (imageUrl && imageUrl.includes('/temp/')) {
            const urlParts = imageUrl.split('/marketplace-images/');
            if (urlParts.length > 1) {
              const oldPath = urlParts[1];
              if (oldPath.includes('/temp/')) {
                imagesToMove.push({ index: i, oldPath });
              }
            }
          }
        }

        // Move temp images to listing folder
        for (const { oldPath } of imagesToMove) {
          const fileName = oldPath.split('/').pop();
          const newPath = `${currentUser.id}/${id}/${fileName}`;
          
          // Copy to new location
          const { error: copyError } = await supabase.storage
            .from('marketplace-images')
            .copy(oldPath, newPath);

          if (!copyError) {
            // Get new public URL
            const { data: { publicUrl } } = supabase.storage
              .from('marketplace-images')
              .getPublicUrl(newPath);
            
            movedImages.push(publicUrl);
            
            // Delete old temp file
            await supabase.storage
              .from('marketplace-images')
              .remove([oldPath]);
          }
        }

        // Update images array with moved URLs
        if (movedImages.length > 0) {
          finalImages = formData.images.map((url, idx) => {
            const moveInfo = imagesToMove.find(m => m.index === idx);
            if (moveInfo) {
              return movedImages.shift();
            }
            return url;
          });
        }
      }

      const listingData = {
        category_id: formData.category_id,
        title: formData.title.trim(),
        description: formData.description.trim(),
        price: parseFloat(formData.price),
        currency: formData.currency,
        listing_type: formData.listing_type,
        condition: formData.condition || null,
        location: formData.location || null,
        latitude: formData.latitude ? parseFloat(formData.latitude) : null,
        longitude: formData.longitude ? parseFloat(formData.longitude) : null,
        images: finalImages,
        tags: formData.tags,
        specifications: formData.specifications,
        availability: formData.availability,
        shipping_info: formData.shipping_info,
        pickup_available: formData.pickup_available,
        delivery_available: formData.delivery_available,
        expires_at: formData.expires_at || null
      };

      let data, error;

      if (isEditing) {
        ({ data, error } = await supabase
          .from('marketplace_listings')
          .update(listingData)
          .eq('id', id)
          .eq('seller_id', currentUser.id)
          .select()
          .single());
      } else {
        ({ data, error } = await supabase
          .from('marketplace_listings')
          .insert([{
            ...listingData,
            seller_id: currentUser.id,
            status: 'active'
          }])
          .select()
          .single());
      }

      if (error) throw error;

      // For new listings, move temp images to the listing folder
      if (!isEditing && data.id) {
        const imagesToMove = [];
        const movedImages = [];

        for (let i = 0; i < finalImages.length; i++) {
          const imageUrl = finalImages[i];
          
          if (imageUrl && imageUrl.includes('/temp/')) {
            const urlParts = imageUrl.split('/marketplace-images/');
            if (urlParts.length > 1) {
              const oldPath = urlParts[1];
              if (oldPath.includes('/temp/')) {
                imagesToMove.push({ index: i, oldPath });
              }
            }
          }
        }

        // Move temp images to listing folder
        for (const { oldPath } of imagesToMove) {
          const fileName = oldPath.split('/').pop();
          const newPath = `${currentUser.id}/${data.id}/${fileName}`;
          
          // Copy to new location
          const { error: copyError } = await supabase.storage
            .from('marketplace-images')
            .copy(oldPath, newPath);

          if (!copyError) {
            // Get new public URL
            const { data: { publicUrl } } = supabase.storage
              .from('marketplace-images')
              .getPublicUrl(newPath);
            
            movedImages.push(publicUrl);
            
            // Delete old temp file
            await supabase.storage
              .from('marketplace-images')
              .remove([oldPath]);
          }
        }

        // Update listing with final image URLs
        if (movedImages.length > 0) {
          const updatedImages = finalImages.map((url, idx) => {
            const moveInfo = imagesToMove.find(m => m.index === idx);
            if (moveInfo) {
              return movedImages.shift();
            }
            return url;
          });

          await supabase
            .from('marketplace_listings')
            .update({ images: updatedImages })
            .eq('id', data.id);
        }
      }

      // Navigate to the listing
      navigate(`/marketplace/${data.id}`);
    } catch (err) {
      console.error(`Error ${isEditing ? 'updating' : 'creating'} listing:`, err);
      setErrors({ submit: err.message || (isEditing ? t(language, 'marketplace.updateFailed') : t(language, 'marketplace.createFailed')) });
    } finally {
      setLoading(false);
    }
  }

  if (!currentUser) {
    return <div className="loading-state">{t(language, 'common.loading')}</div>;
  }

  return (
    <div className="create-listing-container">
      <div className="create-listing-header">
        <h1>{isEditing ? t(language, 'marketplace.editListing') : t(language, 'marketplace.createNewListing')}</h1>
        <button className="back-btn" onClick={() => navigate('/marketplace')}>
          ← {t(language, 'marketplace.backToMarketplace')}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="create-listing-form">
        <div className="form-section">
          <h2>{t(language, 'marketplace.basicInfo')}</h2>
          
          <div className="form-group">
            <label>{t(language, 'marketplace.category')} *</label>
            <select
              name="category_id"
              value={formData.category_id}
              onChange={handleChange}
              className={errors.category_id ? 'error' : ''}
            >
              <option value="">{t(language, 'marketplace.selectCategory')}</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
            {errors.category_id && <span className="error-message">{errors.category_id}</span>}
          </div>

          <div className="form-group">
            <label>{t(language, 'common.title')} *</label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder={t(language, 'marketplace.titlePlaceholder')}
              className={errors.title ? 'error' : ''}
            />
            {errors.title && <span className="error-message">{errors.title}</span>}
          </div>

          <div className="form-group">
            <label>{t(language, 'common.description')} *</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder={t(language, 'marketplace.descriptionPlaceholder')}
              rows="6"
              className={errors.description ? 'error' : ''}
            />
            {errors.description && <span className="error-message">{errors.description}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>{t(language, 'marketplace.price')} *</label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
                min="0"
                className={errors.price ? 'error' : ''}
              />
              {errors.price && <span className="error-message">{errors.price}</span>}
            </div>

            <div className="form-group">
              <label>{t(language, 'marketplace.currency')}</label>
              <select name="currency" value={formData.currency} onChange={handleChange}>
                <option value="USD">{t(language, 'marketplace.currencyUSD')}</option>
                <option value="EUR">{t(language, 'marketplace.currencyEUR')}</option>
                <option value="GBP">{t(language, 'marketplace.currencyGBP')}</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>{t(language, 'marketplace.listingType')} *</label>
              <select
                name="listing_type"
                value={formData.listing_type}
                onChange={handleChange}
                className={errors.listing_type ? 'error' : ''}
              >
                <option value="sell">{t(language, 'marketplace.sellType')}</option>
                <option value="rent">{t(language, 'marketplace.rentType')}</option>
                <option value="trade">{t(language, 'marketplace.tradeType')}</option>
                <option value="collaboration">{t(language, 'marketplace.collaborationType')}</option>
                <option value="service">{t(language, 'marketplace.serviceType')}</option>
              </select>
              {errors.listing_type && <span className="error-message">{errors.listing_type}</span>}
            </div>

            {formData.listing_type === 'sell' && (
              <div className="form-group">
                <label>{t(language, 'marketplace.condition')} *</label>
                <select
                  name="condition"
                  value={formData.condition}
                  onChange={handleChange}
                  className={errors.condition ? 'error' : ''}
                >
                  <option value="">{t(language, 'marketplace.selectCondition')}</option>
                  <option value="new">{t(language, 'marketplace.newCondition')}</option>
                  <option value="like_new">{t(language, 'marketplace.likeNewCondition')}</option>
                  <option value="good">{t(language, 'marketplace.goodCondition')}</option>
                  <option value="fair">{t(language, 'marketplace.fairCondition')}</option>
                  <option value="poor">{t(language, 'marketplace.poorCondition')}</option>
                </select>
                {errors.condition && <span className="error-message">{errors.condition}</span>}
              </div>
            )}
          </div>
        </div>

        <div className="form-section">
          <h2>{t(language, 'marketplace.locationDelivery')}</h2>
          
          <div className="form-group">
            <label>{t(language, 'marketplace.location')}</label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder={t(language, 'marketplace.locationPlaceholder')}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Latitude ({t(language, 'common.optional')})</label>
              <input
                type="number"
                name="latitude"
                value={formData.latitude}
                onChange={handleChange}
                placeholder="e.g., 40.7128"
                step="any"
              />
            </div>

            <div className="form-group">
              <label>Longitude ({t(language, 'common.optional')})</label>
              <input
                type="number"
                name="longitude"
                value={formData.longitude}
                onChange={handleChange}
                placeholder="e.g., -74.0060"
                step="any"
              />
            </div>
          </div>

          <div className="form-group checkbox-group">
            <label>
              <input
                type="checkbox"
                name="pickup_available"
                checked={formData.pickup_available}
                onChange={handleChange}
              />
              {t(language, 'marketplace.pickupAvailable')}
            </label>
          </div>

          <div className="form-group checkbox-group">
            <label>
              <input
                type="checkbox"
                name="delivery_available"
                checked={formData.delivery_available}
                onChange={handleChange}
              />
              {t(language, 'marketplace.deliveryAvailable')}
            </label>
          </div>
        </div>

        <div className="form-section">
          <h2>{t(language, 'marketplace.images')}</h2>
          <div className="form-group">
            <label>{t(language, 'marketplace.uploadImage')}</label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageUpload}
              className="file-input"
              disabled={uploadingImages}
            />
            {uploadingImages && (
              <div className="upload-progress">
                <p>{t(language, 'marketplace.uploadingImages') || 'Uploading images...'}</p>
              </div>
            )}
            {errors.images && <span className="error-message">{errors.images}</span>}
            {formData.images.length > 0 && (
              <div className="image-preview-grid">
                {formData.images.map((url, index) => (
                  <div key={index} className="image-preview">
                    <img src={url} alt={`Preview ${index + 1}`} />
                    <button
                      type="button"
                      onClick={() => removeImage(index)}
                      className="remove-image-btn"
                      disabled={uploadingImages}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="form-section">
          <h2>{t(language, 'marketplace.additionalDetails')}</h2>
          
          <div className="form-group">
            <label>{t(language, 'marketplace.tags')} ({t(language, 'marketplace.commaSeparated')})</label>
            <input
              type="text"
              value={formData.tags.join(', ')}
              onChange={handleTagsChange}
              placeholder={t(language, 'marketplace.tagsPlaceholder')}
            />
          </div>

          <div className="form-group">
            <label>{t(language, 'marketplace.expiresAt')} ({t(language, 'common.optional')})</label>
            <input
              type="datetime-local"
              name="expires_at"
              value={formData.expires_at}
              onChange={handleChange}
            />
          </div>
        </div>

        {errors.submit && (
          <div className="error-banner">{errors.submit}</div>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="cancel-btn"
            onClick={() => navigate('/marketplace')}
          >
            {t(language, 'common.cancel')}
          </button>
          <button
            type="submit"
            className="submit-btn"
            disabled={loading}
          >
            {loading ? (isEditing ? t(language, 'common.updating') : t(language, 'common.creating')) : (isEditing ? t(language, 'marketplace.updateListing') : t(language, 'marketplace.publishListing'))}
          </button>
        </div>
      </form>
    </div>
  );
}

