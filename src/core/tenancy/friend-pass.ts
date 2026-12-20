import { z } from 'zod';

// El pase para un amigo (PR 6.5, D-fase6-8) y el @usuario del coach (D-fase6-6).
// Lógica pura: lo que llega de la base de datos se valida aquí.

const friendPassSchema = z.object({
  allowed: z.boolean(),
  code: z.string().nullable(),
  last_used_at: z.string().nullable(),
  next_available_at: z.string().nullable(),
});

export interface FriendPass {
  /** `false` si el flag, el ajuste del coach o su estado no le dejan invitar. */
  allowed: boolean;
  /** El pase activo, si ya lo creó y nadie lo ha usado. */
  code: string | null;
  /** Cuándo podrá crear otro, si ya usó uno hace menos de 30 días. */
  nextAvailableAt: string | null;
}

export function parseFriendPass(value: unknown): FriendPass {
  const parsed = friendPassSchema.parse(value);
  return {
    allowed: parsed.allowed,
    code: parsed.code,
    nextAvailableAt: parsed.next_available_at,
  };
}

export type CreateFriendPassResult =
  | { status: 'ok'; code: string }
  | {
      status: 'not_allowed' | 'disabled' | 'already_active' | 'limit_reached' | 'offline' | 'error';
    };

/** Los errores que lanza `create_friend_pass`, como estados de la pantalla. */
export function friendPassErrorStatus(
  message: string | undefined,
): Exclude<CreateFriendPassResult['status'], 'ok' | 'offline'> {
  switch (message) {
    case 'not_allowed':
      return 'not_allowed';
    case 'friend_pass_disabled':
      return 'disabled';
    case 'pass_already_active':
      return 'already_active';
    case 'pass_limit_reached':
      return 'limit_reached';
    default:
      return 'error';
  }
}

/** El enlace que se comparte: abre la pantalla de unirse con el código ya puesto. */
export function friendPassLink(origin: string, code: string): string {
  return `${origin}/join?code=${encodeURIComponent(code)}`;
}

export const HANDLE_MAX = 30;

// Igual que el check de tenants.instagram_handle (PR 6.5).
const handleSchema = z.string().regex(/^[A-Za-z0-9._]{1,30}$/u);

export type HandleInput = { status: 'ok'; value: string | null } | { status: 'invalid' };

/** Lo que escribe el coach: vacío o solo "@" es "sin @usuario"; con o sin arroba delante. */
export function parseHandleInput(text: string): HandleInput {
  const value = text.trim().replace(/^@+/u, '').trim();
  if (value === '') {
    return { status: 'ok', value: null };
  }
  return handleSchema.safeParse(value).success ? { status: 'ok', value } : { status: 'invalid' };
}

export type SaveSharingResult = 'ok' | 'invalid' | 'not_allowed' | 'offline' | 'error';

const sharingRowSchema = z.object({
  friend_pass_enabled: z.boolean(),
  instagram_handle: handleSchema.nullable(),
});

export interface SharingSettings {
  friendPassEnabled: boolean;
  instagramHandle: string | null;
}

export function parseSharingSettings(row: unknown): SharingSettings {
  const parsed = sharingRowSchema.parse(row);
  return {
    friendPassEnabled: parsed.friend_pass_enabled,
    instagramHandle: parsed.instagram_handle,
  };
}

const invitedRowsSchema = z.array(
  z.object({ user_id: z.string(), invited_by: z.string().nullable() }),
);

export interface FriendInvitation {
  /** Quien entró con el pase y quien se lo dio. */
  guestId: string;
  hostId: string;
}

/** Quién entró con el pase de quién: solo las filas con `invited_by`. */
export function parseInvitations(rows: unknown): FriendInvitation[] {
  return invitedRowsSchema
    .parse(rows)
    .flatMap((row) =>
      row.invited_by === null ? [] : [{ guestId: row.user_id, hostId: row.invited_by }],
    );
}
