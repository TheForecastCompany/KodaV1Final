// src/geocodeAddress.js
import axios from 'axios';

const OPENCAGE_API_KEY = 'a51c8071781e490da48184bfe651017d'; // store this securely for production

export async function geocodeAddress(address) {
  const url = `https://api.opencagedata.com/geocode/v1/json?q=${encodeURIComponent(
    address
  )}&key=${OPENCAGE_API_KEY}`;

  try {
    const res = await axios.get(url);
    const result = res.data.results?.[0];
    if (!result) return null;

    return {
      latitude: result.geometry.lat,
      longitude: result.geometry.lng,
    };
  } catch (err) {
    console.error('Geocoding failed:', err);
    return null;
  }
}
