'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, ExternalLink, Layers3, MapPin, Plus, Search, ShieldAlert, Warehouse } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { locationApi } from '@/features/locations/location-api';
import type { BuildingRecord, FacilityRecord, RoomRecord, VenueInput, VenueRecord } from '@/features/locations/location-types';
import { AdminMapPicker } from '@/features/locations/components/admin-map-picker';
import { FloorPlanPicker } from '@/features/locations/components/floor-plan-picker';
import { VenueFormModal } from '@/features/locations/components/venue-form-modal';
import { isValidCoordinatePair } from '@/features/locations/map-config';

type EntityKind = 'venue' | 'building' | 'room' | 'facility';
type Entity = VenueRecord | BuildingRecord | RoomRecord | FacilityRecord;
type Field = { name: string; label: string; type?: 'text' | 'number' | 'url' | 'email' | 'tel' | 'textarea' | 'select' | 'checkbox'; required?: boolean; options?: Array<{ value: string; label: string }> };
type EditTarget = { kind: EntityKind; record?: Entity };
const entityId = (record: Entity) => record.id;
const kindTitle: Record<EntityKind, string> = { venue: 'Venue', building: 'Building', room: 'Room', facility: 'Facility' };
const categories = ['CONFERENCE_CENTER', 'UNIVERSITY', 'HOTEL', 'AUDITORIUM', 'VIRTUAL', 'OTHER'];
const roomTypes = ['AUDITORIUM', 'CONFERENCE_HALL', 'SEMINAR_ROOM', 'CLASSROOM', 'LABORATORY', 'EXHIBITION_SPACE', 'OTHER'];
const facilityTypes = ['WIFI', 'PARKING', 'ACCESSIBILITY', 'RESTROOM', 'MEDICAL_ASSISTANCE', 'REGISTRATION_DESK', 'CAFETERIA', 'DRINKING_WATER', 'PRAYER_ROOM', 'QUIET_ROOM', 'EMERGENCY_EXIT', 'FIRST_AID', 'OTHER'];

function fieldsFor(kind: EntityKind, venues: VenueRecord[], buildings: BuildingRecord[], rooms: RoomRecord[]): Field[] {
  const venueOptions = venues.map((venue) => ({ value: venue.id, label: `${venue.name}  -  ${venue.venueCode ?? 'No code'}` }));
  const buildingOptions = [{ value: '', label: 'No building (venue room)' }, ...buildings.map((building) => ({ value: building.id, label: `${building.name}  -  ${building.buildingCode}` }))];
  if (kind === 'venue') return [
    { name: 'name', label: 'Venue name', required: true }, { name: 'venueCode', label: 'Venue code', required: true },
    { name: 'category', label: 'Venue category', type: 'select', options: categories.map((value) => ({ value, label: value.replaceAll('_', ' ') })) },
    { name: 'address', label: 'Street address', type: 'textarea' }, { name: 'city', label: 'City' }, { name: 'state', label: 'State / region' },
    { name: 'country', label: 'Country' }, { name: 'postalCode', label: 'Postal code' }, { name: 'latitude', label: 'Latitude', type: 'number' },
    { name: 'longitude', label: 'Longitude', type: 'number' }, { name: 'mapZoom', label: 'OSM Map Zoom (1-20)', type: 'number' },
    { name: 'entranceLatitude', label: 'Main Entrance Latitude', type: 'number' }, { name: 'entranceLongitude', label: 'Main Entrance Longitude', type: 'number' },
    { name: 'mapUrl', label: 'External map link', type: 'url' },
    { name: 'contactName', label: 'Venue contact name' }, { name: 'contactPhone', label: 'Venue contact phone', type: 'tel' },
    { name: 'accessibilityInfo', label: 'Accessibility information', type: 'textarea' }, { name: 'parkingInfo', label: 'Parking information', type: 'textarea' },
    { name: 'description', label: 'Description', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
  ];
  if (kind === 'building') return [
    { name: 'venueId', label: 'Venue', type: 'select', required: true, options: venueOptions }, { name: 'name', label: 'Building name', required: true },
    { name: 'buildingCode', label: 'Building code', required: true }, { name: 'description', label: 'Description', type: 'textarea' },
    { name: 'locationNotes', label: 'Location notes', type: 'textarea' }, { name: 'latitude', label: 'Latitude', type: 'number' },
    { name: 'longitude', label: 'Longitude', type: 'number' }, { name: 'mapZoom', label: 'OSM Map Zoom (1-20)', type: 'number' },
    { name: 'floorPlanUrl', label: 'Floor plan image URL', type: 'url' },
    { name: 'numberOfFloors', label: 'Number of floors', type: 'number' },
    { name: 'accessibilityInfo', label: 'Accessibility information', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
  ];
  if (kind === 'room') return [
    { name: 'venueId', label: 'Venue', type: 'select', required: true, options: venueOptions }, { name: 'buildingId', label: 'Building', type: 'select', options: buildingOptions },
    { name: 'name', label: 'Room name', required: true }, { name: 'roomCode', label: 'Room code', required: true },
    { name: 'floorNumber', label: 'Floor number', type: 'number' },
    { name: 'indoorX', label: 'Floor plan X position (%)', type: 'number' }, { name: 'indoorY', label: 'Floor plan Y position (%)', type: 'number' },
    { name: 'capacity', label: 'Capacity', type: 'number' },
    { name: 'roomType', label: 'Room type', type: 'select', options: roomTypes.map((value) => ({ value, label: value.replaceAll('_', ' ') })) },
    { name: 'seatingArrangement', label: 'Seating arrangement' }, { name: 'avEquipment', label: 'AV equipment (one per line)', type: 'textarea' },
    { name: 'description', label: 'Description', type: 'textarea' }, { name: 'accessibilityInfo', label: 'Accessibility features', type: 'textarea' },
    { name: 'directions', label: 'Directions / location notes', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
  ];
  return [
    { name: 'facilityType', label: 'Facility type', type: 'select', options: facilityTypes.map((value) => ({ value, label: value.replaceAll('_', ' ') })) },
    { name: 'name', label: 'Display name', required: true },
    { name: 'locationId', label: 'Location', type: 'select', options: [
      { value: 'EDITION:', label: 'Conference-wide' },
      ...venues.map((item) => ({ value: `VENUE:${item.id}`, label: `Venue  -  ${item.name}` })),
      ...buildings.map((item) => ({ value: `BUILDING:${item.id}`, label: `Building  -  ${item.name}` })),
      ...rooms.map((item) => ({ value: `ROOM:${item.id}`, label: `Room  -  ${item.name} (${item.roomCode})` })),
    ] },
    { name: 'description', label: 'Description', type: 'textarea' }, { name: 'details', label: 'Service details', type: 'textarea' },
    { name: 'directions', label: 'Directions', type: 'textarea' }, { name: 'isActive', label: 'Active', type: 'checkbox' },
  ];
}

function initialForm(kind: EntityKind, record?: Entity): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = { isActive: true };
  if (!record) {
    if (kind === 'venue') values.category = 'OTHER';
    if (kind === 'room') { values.roomType = 'OTHER'; values.avEquipment = ''; }
    if (kind === 'facility') { values.facilityType = 'OTHER'; values.locationType = 'EDITION'; values.locationId = 'EDITION:'; }
    return values;
  }
  for (const [key, value] of Object.entries(record)) {
    if (key === 'venue' || key === 'building' || key === 'room' || key === '_count' || key === 'facilities' || key === 'rooms' || key === 'buildings' || key === 'sessions') continue;
    if (key === 'avEquipment' && Array.isArray(value)) values[key] = value.join('\n');
    else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') values[key] = String(value);
    else if (value === null) values[key] = '';
  }
  if (kind === 'facility' && 'locationType' in record) values.locationId = `${record.locationType}:${record.locationId ?? ''}`;
  return values;
}

function parseForm(kind: EntityKind, form: FormData): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const [key, rawValue] of form.entries()) {
    const value = String(rawValue).trim();
    if (['latitude', 'longitude', 'mapZoom', 'entranceLatitude', 'entranceLongitude', 'indoorX', 'indoorY', 'numberOfFloors', 'floorNumber', 'capacity'].includes(key)) data[key] = value ? Number(value) : null;
    else if (key === 'avEquipment') data[key] = value.split('\n').map((item) => item.trim()).filter(Boolean);
    else if (key === 'locationId') data[key] = value || null;
    else data[key] = value || null;
  }
  data.isActive = form.get('isActive') === 'on';
  if (kind === 'facility') {
    const raw = String(form.get('locationId') ?? '');
    if (raw.includes(':')) {
      const [locationType, locationId] = raw.split(':');
      data.locationType = locationType;
      data.locationId = locationType === 'EDITION' ? null : locationId;
    } else {
      data.locationType = 'EDITION';
      data.locationId = null;
    }
  }
  return data;
}

function safeMapUrl(value: string | null) {
  if (!value) return null;
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.toString() : null; }
  catch { return null; }
}

export default function VenueManagementPage() {
  const { activeConference, accessToken, hasPermission } = useSession();
  const queryClient = useQueryClient();
  const canReadVenue = hasPermission('venue.read');
  const canReadBuilding = hasPermission('building.read');
  const canReadRoom = hasPermission('room.read');
  const canReadFacility = hasPermission('facility.read');
  const canReadAny = canReadVenue || canReadBuilding || canReadRoom || canReadFacility;
  const canManage: Record<EntityKind, boolean> = {
    venue: hasPermission('venue.manage'), building: hasPermission('building.manage'), room: hasPermission('room.manage'), facility: hasPermission('facility.manage'),
  };
  const tabs = useMemo(() => [
    ...(canReadVenue ? [{ id: 'venue' as const, label: 'Venues', icon: MapPin }] : []),
    ...(canReadBuilding ? [{ id: 'building' as const, label: 'Buildings', icon: Building2 }] : []),
    ...(canReadRoom ? [{ id: 'room' as const, label: 'Rooms', icon: Warehouse }] : []),
    ...(canReadFacility ? [{ id: 'facility' as const, label: 'Facilities', icon: Layers3 }] : []),
  ], [canReadVenue, canReadBuilding, canReadRoom, canReadFacility]);
  const [activeTab, setActiveTab] = useState<EntityKind>('venue');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const editionId = activeConference?.id;
  const token = accessToken;
  const enabled = Boolean(editionId && token);

  const selectedTab = tabs.some((tab) => tab.id === activeTab) ? activeTab : tabs[0]?.id ?? 'venue';

  const filters = { q: search, page, limit: 20, ...(activeFilter === 'all' ? {} : { isActive: activeFilter === 'true' }) };
  const venueQuery = useQuery({ queryKey: ['locations', editionId, 'venues', search, page, activeFilter], queryFn: ({ signal }) => locationApi.venues(token!, editionId!, filters, signal), enabled: enabled && canReadVenue });
  const buildingQuery = useQuery({ queryKey: ['locations', editionId, 'buildings', search, page, activeFilter], queryFn: ({ signal }) => locationApi.buildings(token!, editionId!, filters, signal), enabled: enabled && canReadBuilding });
  const roomQuery = useQuery({ queryKey: ['locations', editionId, 'rooms', search, page, activeFilter], queryFn: ({ signal }) => locationApi.rooms(token!, editionId!, filters, signal), enabled: enabled && canReadRoom });
  const facilityQuery = useQuery({ queryKey: ['locations', editionId, 'facilities', search, page, activeFilter], queryFn: ({ signal }) => locationApi.facilities(token!, editionId!, filters, signal), enabled: enabled && canReadFacility });
  const venueOptionsQuery = useQuery({ queryKey: ['locations', editionId, 'venue-options'], queryFn: ({ signal }) => locationApi.venues(token!, editionId!, { page: 1, limit: 100 }, signal), enabled: enabled && (canReadVenue || canManage.building || canManage.room || canManage.facility), staleTime: 30_000 });
  const buildingOptionsQuery = useQuery({ queryKey: ['locations', editionId, 'building-options'], queryFn: ({ signal }) => locationApi.buildings(token!, editionId!, { page: 1, limit: 100 }, signal), enabled: enabled && (canManage.room || canManage.facility), staleTime: 30_000 });
  const roomOptionsQuery = useQuery({ queryKey: ['locations', editionId, 'room-options'], queryFn: ({ signal }) => locationApi.rooms(token!, editionId!, { page: 1, limit: 100 }, signal), enabled: enabled && canManage.facility, staleTime: 30_000 });
  const venueDetailQuery = useQuery({ queryKey: ['locations', editionId, 'venue-detail', selectedVenueId], queryFn: ({ signal }) => locationApi.venue(token!, editionId!, selectedVenueId, signal), enabled: Boolean(enabled && selectedVenueId && canReadVenue) });
  const roomDetailQuery = useQuery({ queryKey: ['locations', editionId, 'room-detail', selectedRoomId], queryFn: ({ signal }) => locationApi.room(token!, editionId!, selectedRoomId, signal), enabled: Boolean(enabled && selectedRoomId && canReadRoom) });

  const mutation = useMutation({ mutationFn: async (task: Promise<unknown>) => task, onSuccess: async () => {
    setEditing(null); setErrorMessage(''); await queryClient.invalidateQueries({ queryKey: ['locations', editionId] });
    await queryClient.invalidateQueries({ queryKey: ['programme-venues', editionId] });
    await queryClient.invalidateQueries({ queryKey: ['programme-sessions', editionId] });
    await queryClient.invalidateQueries({ queryKey: ['programme-overview', editionId] });
  }, onError: (error) => setErrorMessage(error instanceof Error ? error.message : 'The location change could not be saved.') });

  const venues = venueOptionsQuery.data?.items ?? venueQuery.data?.items ?? [];
  const buildings = buildingOptionsQuery.data?.items ?? buildingQuery.data?.items ?? [];
  const roomsForFacilities = roomOptionsQuery.data?.items ?? roomQuery.data?.items ?? [];
  const queryForTab = selectedTab === 'venue' ? venueQuery : selectedTab === 'building' ? buildingQuery : selectedTab === 'room' ? roomQuery : facilityQuery;
  const rows: Entity[] = selectedTab === 'venue' ? venueQuery.data?.items ?? [] : selectedTab === 'building' ? buildingQuery.data?.items ?? [] : selectedTab === 'room' ? roomQuery.data?.items ?? [] : facilityQuery.data?.items ?? [];
  const pagination = queryForTab.data?.pagination;
  const fields = editing ? fieldsFor(editing.kind, venues, buildings, roomsForFacilities) : [];
  const formInitial = editing ? initialForm(editing.kind, editing.record) : {};

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editionId || !token || !editing) return;
    const data = parseForm(editing.kind, new FormData(event.currentTarget));
    const record = editing.record;
    let task: Promise<unknown>;
    if (editing.kind === 'venue') task = record
      ? locationApi.updateVenue(token, editionId, record.id, data as never)
      : locationApi.createVenue(token, editionId, data as never);
    else if (editing.kind === 'building') {
      const venueId = String(data.venueId ?? (record && 'venueId' in record ? record.venueId : ''));
      delete data.venueId;
      task = record ? locationApi.updateBuilding(token, editionId, record.id, data as never) : locationApi.createBuilding(token, editionId, venueId, data as never);
    } else if (editing.kind === 'room') {
      const venueId = String(data.venueId ?? (record && 'venueId' in record ? record.venueId : ''));
      delete data.venueId;
      task = record ? locationApi.updateRoom(token, editionId, record.id, data as never) : locationApi.createRoom(token, editionId, venueId, data as never);
    } else task = record
      ? locationApi.updateFacility(token, editionId, record.id, data as never)
      : locationApi.createFacility(token, editionId, data as never);
    mutation.mutate(task);
  }

  function toggleStatus(kind: EntityKind, record: Entity) {
    if (!editionId || !token) return;
    const input = { isActive: !record.isActive };
    const task = kind === 'venue' ? locationApi.updateVenue(token, editionId, record.id, input)
      : kind === 'building' ? locationApi.updateBuilding(token, editionId, record.id, input)
        : kind === 'room' ? locationApi.updateRoom(token, editionId, record.id, input)
          : locationApi.updateFacility(token, editionId, record.id, input);
    mutation.mutate(task);
  }

  if (!activeConference) return <div className="page-stack"><header><p className="eyebrow">WORKSPACE</p><h1>Venues &amp; locations</h1></header><Card className="empty-module"><MapPin size={24} /><h2>Select a conference edition</h2><p className="muted">Choose an edition from the navigation bar to manage its locations.</p></Card></div>;
  if (!canReadAny) return <div className="page-stack"><header><p className="eyebrow">ACCESS RESTRICTED</p><h1>Venues &amp; locations</h1></header><Card className="empty-module"><ShieldAlert size={24} /><h2>Permission denied</h2><p className="muted">Your conference membership cannot read location information.</p></Card></div>;

  return (
    <div className="page-stack locations-page">
      <header className="locations-header"><div><p className="eyebrow">WORKSPACE  -  {activeConference.editionCode}</p><h1>Venues &amp; locations</h1><p className="muted">Manage the places, rooms and services for <strong>{activeConference.name}</strong>.</p></div>
        {canManage[selectedTab] && <button type="button" className="button button--primary" onClick={() => { setErrorMessage(''); setEditing({ kind: selectedTab }); }}><Plus size={16} />Add {kindTitle[selectedTab]}</button>}
      </header>

      <section className="locations-metrics" aria-label="Location summary">
        {[
          { label: 'Venues', count: venueQuery.data?.pagination.total, icon: MapPin },
          { label: 'Buildings', count: buildingQuery.data?.pagination.total, icon: Building2 },
          { label: 'Rooms', count: roomQuery.data?.pagination.total, icon: Warehouse },
          { label: 'Facilities', count: facilityQuery.data?.pagination.total, icon: Layers3 },
        ].filter(({ label }) => label === 'Venues' ? canReadVenue : label === 'Buildings' ? canReadBuilding : label === 'Rooms' ? canReadRoom : canReadFacility).map(({ label, count, icon: Icon }) => <Card className="locations-metric" key={label}><span className="locations-metric__icon"><Icon size={17} /></span><div><span>{label}</span><strong>{count ?? '--'}</strong></div></Card>)}
      </section>

      <Card className="locations-tabs-card"><nav className="locations-tabs" aria-label="Location sections">{tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={`locations-tab${selectedTab === id ? ' locations-tab--active' : ''}`} aria-current={selectedTab === id ? 'page' : undefined} onClick={() => { setActiveTab(id); setPage(1); setSearch(''); }}><Icon size={16} />{label}</button>)}</nav></Card>

      {errorMessage && <div className="locations-alert" role="alert">{errorMessage}</div>}
      {queryForTab.isError && <Card className="locations-alert" role="alert">Could not load {kindTitle[selectedTab].toLowerCase()} records. Refresh the page and try again.</Card>}

      <div className="locations-directory-heading"><div><h2>{kindTitle[selectedTab]} directory</h2><p className="muted">Search and maintain the conference location directory.</p></div>{pagination && <span className="locations-count">{pagination.total} total</span>}</div>
      <Card className="locations-filter"><Search size={17} /><label className="sr-only" htmlFor="location-search">Search {kindTitle[selectedTab].toLowerCase()} records</label><input id="location-search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder={`Search ${kindTitle[selectedTab].toLowerCase()}...`} /><select aria-label="Filter by status" value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value as 'all' | 'true' | 'false'); setPage(1); }}><option value="all">All statuses</option><option value="true">Active</option><option value="false">Inactive</option></select></Card>

      <Card className="locations-table-card">
        {queryForTab.isLoading ? <div className="locations-loading">Loading {kindTitle[selectedTab].toLowerCase()} directory...</div> : rows.length === 0 ? <div className="locations-empty"><MapPin size={24} /><strong>No {kindTitle[selectedTab].toLowerCase()} records found</strong><span>{search ? 'Try a different search.' : 'Add a location to get started.'}</span></div> : <div className="locations-table-wrap"><table className="locations-table"><thead><tr>{selectedTab === 'venue' ? <><th>Venue</th><th>Address</th><th>Buildings</th><th>Rooms</th></> : selectedTab === 'building' ? <><th>Building</th><th>Venue</th><th>Floors</th><th>Rooms</th></> : selectedTab === 'room' ? <><th>Room</th><th>Venue / building</th><th>Capacity</th><th>Sessions</th></> : <><th>Facility</th><th>Type</th><th>Location</th><th>Details</th></>}<th>Status</th><th>Actions</th></tr></thead><tbody>
          {rows.map((record) => <tr key={entityId(record)}>
            {selectedTab === 'venue' && 'venueCode' in record && <><td><strong>{record.name}</strong><small>{record.venueCode ?? 'No code'}  -  {record.category.replaceAll('_', ' ')}</small></td><td><div>{[record.address, record.city, record.country].filter(Boolean).join(', ') || '--'}</div>{isValidCoordinatePair(record.latitude, record.longitude) ? <small className="text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 size={12} /> Map pinned</small> : <small className="text-amber-700">No map coordinates</small>}</td><td>{record._count?.buildings ?? 0}</td><td>{record._count?.rooms ?? 0}</td></>}
            {selectedTab === 'building' && 'buildingCode' in record && <><td><strong>{record.name}</strong><small>{record.buildingCode}</small></td><td>{record.venue?.name ?? '--'}</td><td>{record.numberOfFloors ?? '--'}</td><td>{record._count?.rooms ?? 0}</td></>}
            {selectedTab === 'room' && 'roomCode' in record && <><td><strong>{record.name}</strong><small>{record.roomCode}  -  {record.roomType.replaceAll('_', ' ')}</small></td><td>{record.venue?.name ?? '--'}{record.building?.name ? `  -  ${record.building.name}` : ''}{record.floorNumber !== null ? `  -  Floor ${record.floorNumber}` : ''}</td><td>{record.capacity ?? '--'}</td><td>{record._count?.sessions ?? 0}</td></>}
            {selectedTab === 'facility' && 'facilityType' in record && <><td><strong>{record.name}</strong><small>{record.description ?? '--'}</small></td><td>{record.facilityType.replaceAll('_', ' ')}</td><td>{record.locationType === 'EDITION' ? 'Conference-wide' : record.venue?.name ?? record.building?.name ?? record.room?.name ?? '--'}</td><td>{record.details ?? record.directions ?? '--'}</td></>}
            <td><span className={`locations-status${record.isActive ? ' locations-status--active' : ''}`}>{record.isActive ? 'Active' : 'Inactive'}</span></td>
            <td><div className="locations-row-actions" onClick={(event) => event.stopPropagation()}>{canManage[selectedTab] && <><button className="locations-action" type="button" onClick={() => { setErrorMessage(''); setEditing({ kind: selectedTab, record }); }}>Edit</button><button className="locations-action" type="button" onClick={() => toggleStatus(selectedTab, record)}>{record.isActive ? 'Deactivate' : 'Activate'}</button></>}{selectedTab === 'venue' && canReadVenue && <><button className="locations-action" type="button" onClick={() => setSelectedVenueId(record.id)}>Details</button><Link className="locations-action" href={`/dashboard/venues/${record.id}`}>Workspace</Link></>}{selectedTab === 'room' && canReadRoom && <button className="locations-action" type="button" onClick={() => setSelectedRoomId(record.id)}>Sessions</button>}</div></td>
          </tr>)}
        </tbody></table></div>}
        {pagination && pagination.totalPages > 1 && <div className="locations-pagination"><span>Page {pagination.page} of {pagination.totalPages}</span><div><button type="button" className="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><button type="button" className="button" disabled={page >= pagination.totalPages} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>}
      </Card>

      {selectedVenueId && selectedTab === 'venue' && canReadVenue && <Card className="locations-detail"><div className="locations-detail-heading"><div><h2>{venueDetailQuery.data?.name ?? 'Venue details'}</h2><p className="muted">Verified details are provided by the conference administrator.</p></div><button type="button" className="locations-action" onClick={() => setSelectedVenueId('')}>Close</button></div>{venueDetailQuery.isLoading ? <div className="locations-loading">Loading venue details...</div> : venueDetailQuery.data && <div className="locations-detail-grid"><div><span>Address</span><strong>{[venueDetailQuery.data.address, venueDetailQuery.data.city, venueDetailQuery.data.state, venueDetailQuery.data.country, venueDetailQuery.data.postalCode].filter(Boolean).join(', ') || 'Address not provided'}</strong></div><div><span>Contact</span><strong>{[venueDetailQuery.data.contactName, venueDetailQuery.data.contactPhone].filter(Boolean).join('  -  ') || 'Not provided'}</strong></div><div><span>Accessibility</span><strong>{venueDetailQuery.data.accessibilityInfo ?? 'Not provided'}</strong></div><div><span>Parking</span><strong>{venueDetailQuery.data.parkingInfo ?? 'Not provided'}</strong></div>{safeMapUrl(venueDetailQuery.data.mapUrl) && <a href={safeMapUrl(venueDetailQuery.data.mapUrl)!} target="_blank" rel="noopener noreferrer">Open map link <ExternalLink size={14} /></a>}<div className="locations-detail-block"><strong>Buildings and rooms</strong>{venueDetailQuery.data.buildings?.map((building) => <p key={building.id}>{building.name}  -  {building.rooms.length} rooms</p>)}{venueDetailQuery.data.rooms?.map((room) => <p key={room.id}>{room.name}  -  {room.roomCode}  -  {room._count?.sessions ?? 0} sessions</p>)}</div><div className="locations-detail-block"><strong>Facilities</strong>{venueDetailQuery.data.facilities?.map((facility) => <p key={facility.id}>{facility.name}  -  {facility.facilityType.replaceAll('_', ' ')}</p>)}{venueDetailQuery.data.facilities?.length === 0 && <p>None listed</p>}</div></div>}</Card>}
      {selectedRoomId && selectedTab === 'room' && canReadRoom && <Card className="locations-detail"><div className="locations-detail-heading"><div><h2>Room assignment visibility</h2><p className="muted">Session assignments remain managed in Programme Management.</p></div><button type="button" className="locations-action" onClick={() => setSelectedRoomId('')}>Close</button></div>{roomDetailQuery.isLoading ? <div className="locations-loading">Loading room assignments...</div> : <div className="locations-sessions">{roomDetailQuery.data?.sessions?.map((session) => <div key={session.id}><strong>{session.title}</strong><span>{session.sessionDate ?? 'Date pending'}  -  {session.status}</span></div>)}{roomDetailQuery.data?.sessions?.length === 0 && <span>No sessions assigned.</span>}</div>}</Card>}

      {editing?.kind === 'venue' && (
        <VenueFormModal
          venue={editing.record as VenueRecord | undefined}
          isSubmitting={mutation.isPending}
          errorMessage={errorMessage}
          onClose={() => setEditing(null)}
          onSubmit={(data: VenueInput) => {
            if (!editionId || !token) return;
            const record = editing.record;
            const task = record
              ? locationApi.updateVenue(token, editionId, record.id, data)
              : locationApi.createVenue(token, editionId, data);
            mutation.mutate(task);
          }}
        />
      )}

      {editing && editing.kind !== 'venue' && <div className="locations-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}><section className="locations-modal" role="dialog" aria-modal="true" aria-labelledby="location-form-title"><div className="locations-modal-heading"><div><p className="eyebrow">LOCATION DIRECTORY</p><h2 id="location-form-title">{editing.record ? 'Edit' : 'Add'} {kindTitle[editing.kind]}</h2></div><button className="locations-action" type="button" onClick={() => setEditing(null)}>Close</button></div><form onSubmit={submitForm} className="locations-form">
        {editing.kind === 'building' && (
          <div className="mb-4">
            <AdminMapPicker
              latitude={formInitial.latitude ? Number(formInitial.latitude) : null}
              longitude={formInitial.longitude ? Number(formInitial.longitude) : null}
              zoom={formInitial.mapZoom ? Number(formInitial.mapZoom) : 16}
              onChange={(coords) => {
                const latInput = document.querySelector('input[name="latitude"]') as HTMLInputElement | null;
                const lngInput = document.querySelector('input[name="longitude"]') as HTMLInputElement | null;
                const zoomInput = document.querySelector('input[name="mapZoom"]') as HTMLInputElement | null;
                const addrTextarea = document.querySelector('textarea[name="address"]') as HTMLTextAreaElement | null;
                if (latInput) latInput.value = String(coords.latitude);
                if (lngInput) lngInput.value = String(coords.longitude);
                if (zoomInput) zoomInput.value = String(coords.zoom);
                if (addrTextarea && coords.addressSuggestion && !addrTextarea.value) {
                  addrTextarea.value = coords.addressSuggestion;
                }
              }}
              title={`${kindTitle[editing.kind]} Geolocation`}
            />
          </div>
        )}
        {editing.kind === 'room' && (
          <div className="mb-4">
            <FloorPlanPicker
              floorPlanUrl={
                buildings.find((b) => b.id === (editing.record as any)?.buildingId)?.floorPlanUrl ?? null
              }
              indoorX={formInitial.indoorX ? Number(formInitial.indoorX) : null}
              indoorY={formInitial.indoorY ? Number(formInitial.indoorY) : null}
              activeRoomName={String(formInitial.name || 'Room')}
              onChange={(coords) => {
                const xInput = document.querySelector('input[name="indoorX"]') as HTMLInputElement | null;
                const yInput = document.querySelector('input[name="indoorY"]') as HTMLInputElement | null;
                if (xInput) xInput.value = String(coords.indoorX);
                if (yInput) yInput.value = String(coords.indoorY);
              }}
            />
          </div>
        )}
        <div className="locations-form-grid">{fields.map((field) => <label key={field.name} className={`locations-form-field${field.type === 'textarea' ? ' locations-form-field--wide' : ''}${field.type === 'checkbox' ? ' locations-form-field--checkbox' : ''}`}><span>{field.label}</span>{field.type === 'textarea' ? <textarea name={field.name} rows={3} defaultValue={String(formInitial[field.name] ?? '')} required={field.required} /> : field.type === 'select' ? <select name={field.name} defaultValue={String(formInitial[field.name] ?? field.options?.[0]?.value ?? '')} required={field.required}>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : field.type === 'checkbox' ? <input name={field.name} type="checkbox" defaultChecked={Boolean(formInitial[field.name] ?? true)} /> : <input name={field.name} type={field.type ?? 'text'} step={field.type === 'number' ? 'any' : undefined} defaultValue={String(formInitial[field.name] ?? '')} required={field.required} />}</label>)}</div><p className="locations-form-note">Use plain text for directions and facilities. Map links open in a new tab; coordinates are never inferred.</p><div className="locations-modal-actions"><button type="button" className="button" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="button button--primary" disabled={mutation.isPending}>{mutation.isPending ? 'Saving...' : 'Save location'}</button></div></form></section></div>}
    </div>
  );
}
