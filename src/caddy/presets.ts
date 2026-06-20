import type { HeaderRule, Upstream } from "./model";

export type ServicePreset = {
  name: string;
  upstream: Upstream;
  headers: HeaderRule[];
};

export const standardProxyHeaders: HeaderRule[] = [
  { direction: "up", name: "Host", value: "{host}" },
  { direction: "up", name: "X-Real-IP", value: "{remote_host}" },
  {
    direction: "up",
    name: "X-Forwarded-For",
    value: "{header.X-Forwarded-For}",
  },
  { direction: "up", name: "X-Forwarded-Proto", value: "{scheme}" },
];

export const servicePresets: ServicePreset[] = [
  {
    name: "n8n",
    upstream: { scheme: "http", host: "127.0.0.1", port: 5678 },
    headers: standardProxyHeaders,
  },
  {
    name: "Grafana",
    upstream: { scheme: "http", host: "127.0.0.1", port: 3000 },
    headers: standardProxyHeaders,
  },
  {
    name: "Portainer",
    upstream: { scheme: "https", host: "127.0.0.1", port: 9443 },
    headers: standardProxyHeaders,
  },
  {
    name: "Home Assistant",
    upstream: { scheme: "http", host: "127.0.0.1", port: 8123 },
    headers: standardProxyHeaders,
  },
  {
    name: "Generic HTTP service",
    upstream: { scheme: "http", host: "127.0.0.1", port: 8080 },
    headers: standardProxyHeaders,
  },
  {
    name: "Generic container service",
    upstream: { scheme: "http", host: "service-name", port: 80 },
    headers: standardProxyHeaders,
  },
];
