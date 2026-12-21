import { createContext, useContext, type ReactNode } from 'react';
import type { DataClient } from './dataClient';

const ServicesContext = createContext<DataClient | null>(null);

export function ServicesProvider({ client, children }: { client: DataClient; children: ReactNode }) {
  return <ServicesContext.Provider value={client}>{children}</ServicesContext.Provider>;
}

export function useDataClient(): DataClient {
  const client = useContext(ServicesContext);
  if (!client) throw new Error('DataClient no configurado');
  return client;
}
