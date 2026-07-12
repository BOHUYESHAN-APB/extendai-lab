import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DOMAIN_PACK_IDS } from '../discovery/types';
import type {
  DomainPackCatalog,
  DomainPackCatalogEntry,
  DomainPackCatalogPack,
  ResolvedDomainPackEntry,
} from './types';

const fileSpecSchema = z.object({
  path: z.string().min(1),
  role: z.string().min(1),
  reuseMode: z.enum(['direct', 'adapt', 'reference']),
});

const entrySchema = z.object({
  id: z.string().min(1),
  packId: z.enum(DOMAIN_PACK_IDS),
  title: z.string().min(1),
  description: z.string().min(1),
  categories: z.array(z.string().min(1)).min(1),
  keywords: z.array(z.string().min(1)),
  files: z.array(fileSpecSchema).min(1),
});

const packSchema = z.object({
  packId: z.enum(DOMAIN_PACK_IDS),
  description: z.string().min(1),
  entries: z.array(entrySchema).min(1),
});

const catalogSchema = z.object({
  version: z.number().int().positive(),
  generatedAt: z.string().min(1),
  packs: z.array(packSchema).min(1),
});

const cachedCatalogs = new Map<string, DomainPackCatalog>();

function findPackageRoot(startDir: string): string {
  let current = resolve(startDir);
  while (true) {
    if (existsSync(join(current, 'package.json'))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) {
      throw new Error(`Could not find package.json above ${startDir}`);
    }
    current = parent;
  }
}

function isWithinRoot(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return (
    rel === '' ||
    (!rel.startsWith(`..${sep}`) && rel !== '..' && !isAbsolute(rel))
  );
}

function resolveCatalogFilePath(
  resourceRoot: string,
  relativePath: string,
): {
  absolutePath: string;
  relativePath: string;
} {
  const absolutePath = resolve(resourceRoot, relativePath);
  const realPath = realpathSync(absolutePath);
  const realRoot = realpathSync(resourceRoot);

  if (!isWithinRoot(realRoot, realPath)) {
    throw new Error(`Domain pack file escapes resource root: ${relativePath}`);
  }
  if (!statSync(realPath).isFile()) {
    throw new Error(`Domain pack path is not a file: ${relativePath}`);
  }

  return {
    absolutePath: realPath,
    relativePath: relative(realRoot, realPath).replace(/\\/g, '/'),
  };
}

export function getDomainPackResourceRoot(
  currentModuleUrl = import.meta.url,
): string {
  const currentDir = dirname(fileURLToPath(currentModuleUrl));
  return join(findPackageRoot(currentDir), 'resources', 'domain-packs');
}

export function loadDomainPackCatalog(
  resourceRoot = getDomainPackResourceRoot(),
): DomainPackCatalog {
  const cached = cachedCatalogs.get(resourceRoot);
  if (cached) {
    return cached;
  }

  const catalogPath = join(resourceRoot, 'catalog.json');
  const parsed = catalogSchema.parse(
    JSON.parse(readFileSync(catalogPath, 'utf8')),
  );

  for (const pack of parsed.packs) {
    for (const entry of pack.entries) {
      for (const file of entry.files) {
        resolveCatalogFilePath(resourceRoot, file.path);
      }
    }
  }

  cachedCatalogs.set(resourceRoot, parsed);
  return parsed;
}

export function getDomainPack(
  catalog: DomainPackCatalog,
  packId: DomainPackCatalogPack['packId'],
): DomainPackCatalogPack {
  const pack = catalog.packs.find((item) => item.packId === packId);
  if (!pack) {
    throw new Error(`Unknown domain pack: ${packId}`);
  }
  return pack;
}

export function resolveDomainPackEntry(
  resourceRoot: string,
  entry: DomainPackCatalogEntry,
  score: number,
): ResolvedDomainPackEntry {
  return {
    ...entry,
    score,
    files: entry.files.map((file) => {
      const resolved = resolveCatalogFilePath(resourceRoot, file.path);
      return {
        ...file,
        relativePath: `resources/domain-packs/${resolved.relativePath}`,
        content: readFileSync(resolved.absolutePath, 'utf8'),
      };
    }),
  };
}
