export interface HealthStatus {
  service: 'backend';
  status: 'healthy';
  timestamp: string;
}

export function getHealthStatus(): HealthStatus {
  return {
    service: 'backend',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  };
}
