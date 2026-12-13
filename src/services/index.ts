import { detectBackendMode } from '@/lib/firebase/client';
import { FirebaseGenealoRepository } from '@/services/firebase-repository';
import { LocalSandboxRepository } from '@/services/local-sandbox-repository';
import type { GenealoRepository } from '@/services/repository';

let cachedRepo: GenealoRepository | null = null;

export function getRepository(): GenealoRepository {
  if (cachedRepo) return cachedRepo;
  const mode = detectBackendMode();
  cachedRepo =
    mode === 'sandbox' ? new LocalSandboxRepository() : new FirebaseGenealoRepository();
  return cachedRepo;
}
