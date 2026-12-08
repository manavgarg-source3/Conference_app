'use client';

import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, CheckCircle2, AlertCircle } from 'lucide-react';
import type { VenueInput, VenueRecord } from '../location-types';
import { AdminMapPicker } from './admin-map-picker';
import { isValidCoordinatePair } from '../map-config';

interface VenueFormModalProps {
  venue?: VenueRecord;
  isSubmitting: boolean;
  errorMessage?: string;
  onClose: () => void;
  onSubmit: (data: VenueInput) => void;
}

const CATEGORIES = ['CONFERENCE_CENTER', 'UNIVERSITY', 'HOTEL', 'AUDITORIUM', 'VIRTUAL', 'OTHER'] as const;

function suggestCode(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
}

export function VenueFormModal({
  venue,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: VenueFormModalProps) {
  const [name, setName] = useState(venue?.name ?? '');
  const [venueCode, setVenueCode] = useState(venue?.venueCode ?? '');
  const [codeEdited, setCodeEdited] = useState(Boolean(venue?.venueCode));
  const [category, setCategory] = useState<VenueRecord['category']>(venue?.category ?? 'CONFERENCE_CENTER');
  const [address, setAddress] = useState(venue?.address ?? '');
  const [city, setCity] = useState(venue?.city ?? '');
  const [state, setState] = useState(venue?.state ?? '');
  const [country, setCountry] = useState(venue?.country ?? '');
  const [postalCode, setPostalCode] = useState(venue?.postalCode ?? '');
  const [latitude, setLatitude] = useState<number | null>(
    venue?.latitude != null ? Number(venue.latitude) : null,
  );
  const [longitude, setLongitude] = useState<number | null>(
    venue?.longitude != null ? Number(venue.longitude) : null,
  );
  const [mapZoom, setMapZoom] = useState<number>(venue?.mapZoom ?? 16);
  const [entranceLatitude, setEntranceLatitude] = useState<number | null>(
    venue?.entranceLatitude != null ? Number(venue.entranceLatitude) : null,
  );
  const [entranceLongitude, setEntranceLongitude] = useState<number | null>(
    venue?.entranceLongitude != null ? Number(venue.entranceLongitude) : null,
  );
  const [contactName, setContactName] = useState(venue?.contactName ?? '');
  const [contactPhone, setContactPhone] = useState(venue?.contactPhone ?? '');
  const [accessibilityInfo, setAccessibilityInfo] = useState(venue?.accessibilityInfo ?? '');
  const [parkingInfo, setParkingInfo] = useState(venue?.parkingInfo ?? '');
  const [description, setDescription] = useState(venue?.description ?? '');
  const [mapUrl, setMapUrl] = useState(venue?.mapUrl ?? '');
  const [isActive, setIsActive] = useState(venue?.isActive ?? true);
  const [showOptional, setShowOptional] = useState(
    Boolean(venue?.contactName || venue?.contactPhone || venue?.accessibilityInfo || venue?.parkingInfo || venue?.description || venue?.mapUrl),
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const hasAddress = Boolean(address.trim() || city.trim());
  const hasLocation = isValidCoordinatePair(latitude, longitude);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!codeEdited && !venue) {
      setVenueCode(suggestCode(value));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!name.trim()) {
      setLocalError('Venue name is required.');
      return;
    }
    if (!venueCode.trim()) {
      setLocalError('Venue code is required.');
      return;
    }
    if ((latitude == null) !== (longitude == null)) {
      setLocalError('Both latitude and longitude must be provided together.');
      return;
    }
    if (latitude != null && longitude != null && !isValidCoordinatePair(latitude, longitude)) {
      setLocalError('Latitude must be between -90 and 90, and longitude between -180 and 180.');
      return;
    }

    onSubmit({
      name: name.trim(),
      venueCode: venueCode.trim(),
      category,
      address: address.trim() || null,
      city: city.trim() || null,
      state: state.trim() || null,
      country: country.trim() || null,
      postalCode: postalCode.trim() || null,
      latitude,
      longitude,
      mapZoom,
      entranceLatitude,
      entranceLongitude,
      mapUrl: mapUrl.trim() || null,
      contactName: contactName.trim() || null,
      contactPhone: contactPhone.trim() || null,
      accessibilityInfo: accessibilityInfo.trim() || null,
      parkingInfo: parkingInfo.trim() || null,
      description: description.trim() || null,
      isActive,
    });
  };

  return (
    <div
      className="locations-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="locations-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="venue-form-title"
        style={{ maxWidth: '860px' }}
      >
        <div className="locations-modal-heading">
          <div>
            <p className="eyebrow">VENUE SETUP</p>
            <h2 id="venue-form-title">{venue ? 'Edit Venue' : 'Add Venue'}</h2>
          </div>
          <button className="locations-action" type="button" onClick={onClose}>
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-1">
          {/* Status Summary Strip */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs">
            <span className={`inline-flex items-center gap-1 font-medium ${hasAddress ? 'text-emerald-700' : 'text-zinc-500'}`}>
              {hasAddress ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {hasAddress ? 'Address entered' : 'Address pending'}
            </span>
            <span className="text-zinc-300">•</span>
            <span className={`inline-flex items-center gap-1 font-medium ${hasLocation ? 'text-emerald-700' : 'text-amber-700'}`}>
              {hasLocation ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {hasLocation ? `Coordinates verified (${latitude?.toFixed(5)}, ${longitude?.toFixed(5)})` : 'Map location not pinned yet'}
            </span>
          </div>

          {/* 1. Basic Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              1. Basic Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-zinc-700">
                Venue name *
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Bharat Mandapam Convention Center"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700">
                Venue code *
                <input
                  type="text"
                  required
                  value={venueCode}
                  onChange={(e) => {
                    setCodeEdited(true);
                    setVenueCode(e.target.value);
                  }}
                  placeholder="e.g. MAIN-CONV"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono"
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700">
                Venue type
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as VenueRecord['category'])}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm bg-white"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 pt-5">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active &amp; visible to participants
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-3 block text-xs font-medium text-zinc-700">
                Street address
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address or landmark"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700">
                City
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700">
                State / Region
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700">
                Country
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </div>

          {/* 2. Map Location Picker */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              2. Map Location &amp; Coordinates
            </h3>
            <AdminMapPicker
              latitude={latitude}
              longitude={longitude}
              zoom={mapZoom}
              entranceLatitude={entranceLatitude}
              entranceLongitude={entranceLongitude}
              title="Venue Map Pin"
              onChange={(coords) => {
                setLatitude(coords.latitude);
                setLongitude(coords.longitude);
                setMapZoom(coords.zoom);
                if (coords.addressDetails) {
                  if (!address.trim() && coords.addressDetails.streetAddress) {
                    setAddress(coords.addressDetails.streetAddress);
                  }
                  if (!city.trim() && coords.addressDetails.city) {
                    setCity(coords.addressDetails.city);
                  }
                  if (!state.trim() && coords.addressDetails.state) {
                    setState(coords.addressDetails.state);
                  }
                  if (!country.trim() && coords.addressDetails.country) {
                    setCountry(coords.addressDetails.country);
                  }
                  if (!postalCode.trim() && coords.addressDetails.postalCode) {
                    setPostalCode(coords.addressDetails.postalCode);
                  }
                } else if (coords.addressSuggestion && !address.trim()) {
                  setAddress(coords.addressSuggestion);
                }
              }}
              onReset={() => {
                setLatitude(null);
                setLongitude(null);
              }}
            />
          </div>

          {/* 3. Optional Details (Collapsible) */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/50">
            <button
              type="button"
              onClick={() => setShowOptional((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-600"
            >
              <span>3. Optional Details (Contact, Accessibility, Parking)</span>
              {showOptional ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showOptional && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-zinc-200 p-4">
                <label className="block text-xs font-medium text-zinc-700">
                  Contact name
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-zinc-700">
                  Contact phone
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-zinc-700">
                  Accessibility information
                  <textarea
                    rows={2}
                    value={accessibilityInfo}
                    onChange={(e) => setAccessibilityInfo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-zinc-700">
                  Parking information
                  <textarea
                    rows={2}
                    value={parkingInfo}
                    onChange={(e) => setParkingInfo(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="sm:col-span-2 block text-xs font-medium text-zinc-700">
                  Description
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-zinc-700">
                  Postal code
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-xs font-medium text-zinc-700">
                  External map URL
                  <input
                    type="url"
                    value={mapUrl}
                    onChange={(e) => setMapUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                  />
                </label>
              </div>
            )}
          </div>

          {(localError || errorMessage) && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
              {localError || errorMessage}
            </div>
          )}

          <div className="locations-modal-actions">
            <button type="button" className="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button button--primary" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : venue ? 'Save Venue' : 'Create Venue'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
