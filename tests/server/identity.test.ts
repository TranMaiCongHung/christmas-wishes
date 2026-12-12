import { describe, expect, it } from 'vitest';
import { ipBucket } from '../../server/identity';

describe('ipBucket', () => {
  it('gộp các địa chỉ IPv6 cùng dải /64', () => {
    expect(ipBucket('2001:db8:1:2:aaaa::1')).toBe(ipBucket('2001:0DB8:0001:0002:ffff:ffff:ffff:ffff'));
    expect(ipBucket('2001:db8::1')).toBe(ipBucket('2001:db8:0:0:9::'));
    expect(ipBucket('2001:db8:1:2::1')).not.toBe(ipBucket('2001:db8:1:3::1'));
  });

  it('giữ nguyên IPv4', () => {
    expect(ipBucket('203.0.113.7')).toBe('203.0.113.7');
    expect(ipBucket('::ffff:203.0.113.7')).toBe('::ffff:203.0.113.7');
  });
});
