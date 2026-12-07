import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import * as L from 'leaflet';
import type { BusLocationSnapshot, StudentTransport } from '../../core/api/transport';

@Component({
  selector: 'app-bus-map',
  template: '<div #mapHost class="transport-map" role="img" aria-label="Live bus route map"></div>',
  styles: [`
    :host { display: block; }
    .transport-map { width: 100%; min-height: 360px; border-radius: 12px; background: #e9eef4; }
    @media (max-width: 600px) { .transport-map { min-height: 320px; } }
  `],
})
export class BusMap implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) transport!: StudentTransport;
  @Input({ required: true }) snapshot!: BusLocationSnapshot;
  @ViewChild('mapHost') private readonly host!: ElementRef<HTMLDivElement>;

  private map?: L.Map;
  private busMarker?: L.Marker;
  private readonly staticLayers: L.Layer[] = [];
  private animationFrame = 0;
  private routeKey = '';

  ngAfterViewInit(): void {
    this.map = L.map(this.host.nativeElement, { scrollWheelZoom: false });
    // Keep the default OSM tiles for the demo; configure an approved tile provider for production.
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(this.map);
    this.drawRoute();
    this.updateBusMarker();
  }

  ngOnChanges(): void {
    if (!this.map || !this.transport || !this.snapshot) return;
    const routeKey = `${this.transport.bus.routeId}:${this.transport.pickupStop.id}`;
    if (routeKey !== this.routeKey) this.drawRoute();
    this.updateBusMarker();
  }

  ngOnDestroy(): void {
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    this.map?.remove();
  }

  private drawRoute(): void {
    if (!this.map) return;
    this.routeKey = `${this.transport.bus.routeId}:${this.transport.pickupStop.id}`;
    for (const layer of this.staticLayers) layer.removeFrom(this.map);
    this.staticLayers.length = 0;

    const accent = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim() || '#3347d6';
    const stops = [...this.transport.stops].sort((a, b) => a.sequence - b.sequence);
    const route = [...stops.map(stop => L.latLng(stop.lat, stop.lng)), L.latLng(this.transport.schoolLocation.lat, this.transport.schoolLocation.lng)];
    const line = L.polyline(route, { color: accent, weight: 4, opacity: 0.8 }).addTo(this.map);
    this.staticLayers.push(line);

    for (const stop of stops) {
      const isPickup = stop.id === this.transport.pickupStop.id;
      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius: isPickup ? 8 : 5,
        color: isPickup ? accent : '#475569',
        weight: isPickup ? 3 : 1,
        fillColor: isPickup ? '#ffffff' : '#64748b',
        fillOpacity: 1,
      }).bindTooltip(`${stop.name}${isPickup ? ' · Student stop' : ''}`).addTo(this.map);
      this.staticLayers.push(marker);
    }

    const school = L.circleMarker([this.transport.schoolLocation.lat, this.transport.schoolLocation.lng], {
      radius: 9, color: '#166534', weight: 3, fillColor: '#dcfce7', fillOpacity: 1,
    }).bindTooltip(this.transport.schoolLocation.name).addTo(this.map);
    this.staticLayers.push(school);
    this.map.fitBounds(line.getBounds(), { padding: [24, 24] });
  }

  private updateBusMarker(): void {
    if (!this.map || !this.transport || !this.snapshot) return;
    const location = this.snapshot.location;
    const parked = ['parked', 'before-afternoon', 'before-morning'].includes(this.snapshot.state.kind);
    const icon = L.divIcon({
      className: 'transport-bus-icon',
      html: `<span class="bus-marker${parked ? ' is-parked' : ''}" style="--bus-heading:${location.heading}deg"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M7 5h18a3 3 0 0 1 3 3v15a2 2 0 0 1-2 2v2h-3v-2H9v2H6v-2a2 2 0 0 1-2-2V8a3 3 0 0 1 3-3Zm0 4v7h18V9H7Zm1 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm16 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg></span>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    if (!this.busMarker) {
      this.busMarker = L.marker([location.lat, location.lng], { icon, title: `Bus ${this.transport.bus.busNumber}` }).addTo(this.map);
      return;
    }
    this.busMarker.setIcon(icon);
    this.moveMarker(location.lat, location.lng);
  }

  private moveMarker(lat: number, lng: number): void {
    if (!this.busMarker) return;
    if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
    const start = this.busMarker.getLatLng();
    const startedAt = performance.now();
    const duration = 1_200;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      this.busMarker?.setLatLng([
        start.lat + (lat - start.lat) * progress,
        start.lng + (lng - start.lng) * progress,
      ]);
      if (progress < 1) this.animationFrame = requestAnimationFrame(animate);
      else this.animationFrame = 0;
    };
    this.animationFrame = requestAnimationFrame(animate);
  }
}
