import { createToken, transitionToken } from '../src/modules/queue/queue.service';

describe('queue token lifecycle', () => {
  const tenantId = '11111111-1111-1111-1111-111111111111';
  const hospitalId = '22222222-2222-2222-2222-222222222222';

  it('allows valid transitions and stamps timestamps', () => {
    const token = createToken({ tokenId: 'A001', tenantId, hospitalId });
    expect(token.state).toBe('REGISTERED');

    transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'WAITING' });
    const called = transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'CALLED' });
    expect(called.calledAt).toBeInstanceOf(Date);

    const active = transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'ACTIVE' });
    expect(active.startedAt).toBeInstanceOf(Date);

    const done = transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'COMPLETED' });
    expect(done.completedAt).toBeInstanceOf(Date);
  });

  it('rejects invalid transitions', () => {
    createToken({ tokenId: 'A002', tenantId, hospitalId });
    expect(() =>
      transitionToken({ tokenId: 'A002', tenantId, hospitalId, nextState: 'ACTIVE' }),
    ).toThrow('Invalid token transition');
  });
});
