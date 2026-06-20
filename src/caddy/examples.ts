export const n8nExample = `https://n8n.ggs.wa.edu.au,
https://n8n-01.internal.ggs.wa.edu.au,
https://10.50.0.97
{
    tls {
        dns cloudflare {$CLOUDFLARE_API_TOKEN}
    }
    @whitelist {
        remote_ip 10.50.0.0/24 10.40.7.248/29 10.40.7.250/29 192.168.110.3/29
    }
    handle @whitelist {
        reverse_proxy http://127.0.0.1:5678 {
            header_up Host {host}
            header_up X-Real-IP {remote_host}
            header_up X-Forwarded-For {header.X-Forwarded-For}
            header_up X-Forwarded-Proto {scheme}
        }
    }
    handle {
        respond "Access denied. Your IP ({remote_host}) is not whitelisted." 403
    }
    log {
        output stdout
        format console
    }
}
`;

export const defaultDenyMessage =
  "Access denied. Your IP ({remote_host}) is not whitelisted.";
