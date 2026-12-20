import { describe, expect, it } from 'vitest';

import {
  friendPassErrorStatus,
  friendPassLink,
  parseFriendPass,
  parseHandleInput,
  parseInvitations,
  parseSharingSettings,
} from './friend-pass';

describe('parseFriendPass', () => {
  it('lee lo que devuelve get_my_friend_pass', () => {
    expect(
      parseFriendPass({
        allowed: true,
        code: 'K7M49XQ2',
        last_used_at: null,
        next_available_at: null,
      }),
    ).toEqual({ allowed: true, code: 'K7M49XQ2', nextAvailableAt: null });
  });

  it('no acepta una forma que no es la del contrato', () => {
    expect(() => parseFriendPass({ allowed: 'sí' })).toThrow();
  });
});

describe('friendPassErrorStatus', () => {
  it('traduce cada error de create_friend_pass', () => {
    expect(friendPassErrorStatus('not_allowed')).toBe('not_allowed');
    expect(friendPassErrorStatus('friend_pass_disabled')).toBe('disabled');
    expect(friendPassErrorStatus('pass_already_active')).toBe('already_active');
    expect(friendPassErrorStatus('pass_limit_reached')).toBe('limit_reached');
    expect(friendPassErrorStatus('algo raro')).toBe('error');
    expect(friendPassErrorStatus(undefined)).toBe('error');
  });
});

describe('friendPassLink', () => {
  it('abre la pantalla de unirse con el código ya puesto', () => {
    expect(friendPassLink('https://app.example.test', 'K7M49XQ2')).toBe(
      'https://app.example.test/join?code=K7M49XQ2',
    );
  });
});

describe('parseHandleInput (D-fase6-6)', () => {
  it('con o sin arroba y sin espacios', () => {
    expect(parseHandleInput('ironlab')).toEqual({ status: 'ok', value: 'ironlab' });
    expect(parseHandleInput('  @iron.lab_1 ')).toEqual({ status: 'ok', value: 'iron.lab_1' });
  });

  it('vacío, solo espacios o solo "@" quita el @usuario', () => {
    for (const text of ['', '   ', '@', '@@', ' @ ']) {
      expect(parseHandleInput(text)).toEqual({ status: 'ok', value: null });
    }
  });

  it('rechaza lo que el check de la base de datos rechazaría', () => {
    for (const text of ['iron lab', 'iron-lab', 'ñandú', 'a'.repeat(31), 'https://x.test/a']) {
      expect(parseHandleInput(text)).toEqual({ status: 'invalid' });
    }
    expect(parseHandleInput('a'.repeat(30))).toEqual({ status: 'ok', value: 'a'.repeat(30) });
  });
});

describe('parseSharingSettings y parseInvitations', () => {
  it('lee el interruptor y el @usuario', () => {
    expect(
      parseSharingSettings({ friend_pass_enabled: true, instagram_handle: 'ironlab' }),
    ).toEqual({
      friendPassEnabled: true,
      instagramHandle: 'ironlab',
    });
    expect(parseSharingSettings({ friend_pass_enabled: false, instagram_handle: null })).toEqual({
      friendPassEnabled: false,
      instagramHandle: null,
    });
  });

  it('quién entró con el pase de quién; sin invitador, no cuenta', () => {
    expect(
      parseInvitations([
        { user_id: 'b', invited_by: 'a' },
        { user_id: 'c', invited_by: null },
      ]),
    ).toEqual([{ guestId: 'b', hostId: 'a' }]);
  });
});
