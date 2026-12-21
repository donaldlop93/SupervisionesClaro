FROM envoyproxy/envoy:v1.39.6

COPY supabase/docker/envoy.yaml /etc/envoy/envoy.yaml
