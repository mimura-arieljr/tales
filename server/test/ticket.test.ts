import { describe, expect, it } from 'vitest';
import { normalizeTicketUrl, parseTicketLink } from '../../shared/ticket';

describe('parseTicketLink', () => {
  it('Jira board link uses ?selectedIssue', () => {
    expect(parseTicketLink('https://acme.atlassian.net/jira/software/projects/PAY/boards/1?selectedIssue=PAY-214'))
      .toEqual({ key: 'PAY-214', site: 'acme.atlassian.net' });
  });

  it('Jira /browse/ link uses the key path segment', () => {
    expect(parseTicketLink('https://acme.atlassian.net/browse/PAY-214')).toEqual({ key: 'PAY-214', site: 'acme.atlassian.net' });
  });

  it('Linear slug uses the key path segment', () => {
    expect(parseTicketLink('https://linear.app/acme/issue/ENG-42/fix-login-redirect'))
      .toEqual({ key: 'ENG-42', site: 'linear.app' });
  });

  it('selectedIssue wins over a key in the path', () => {
    expect(parseTicketLink('https://jira.example.com/browse/ABC-1?selectedIssue=ABC-2').key).toBe('ABC-2');
  });

  it('GitHub issues and pull requests show #number', () => {
    expect(parseTicketLink('https://github.com/acme/app/issues/123')).toEqual({ key: '#123', site: 'github.com' });
    expect(parseTicketLink('https://github.com/acme/app/pull/88')).toEqual({ key: '#88', site: 'github.com' });
  });

  it('Azure DevOps work items show #number', () => {
    expect(parseTicketLink('https://dev.azure.com/acme/app/_workitems/edit/4567'))
      .toEqual({ key: '#4567', site: 'dev.azure.com' });
  });

  it('anything else is "Open ticket", and www. is dropped from the site', () => {
    expect(parseTicketLink('https://www.example.com/some/page')).toEqual({ key: 'Open ticket', site: 'example.com' });
  });

  it('lowercase look-alikes such as release-2024 are not keys', () => {
    expect(parseTicketLink('https://example.com/release-2024/notes').key).toBe('Open ticket');
  });
});

describe('normalizeTicketUrl', () => {
  it('accepts http and https links', () => {
    expect(normalizeTicketUrl(' https://example.com/browse/PAY-214 ')).toEqual({ ok: true, url: 'https://example.com/browse/PAY-214' });
    expect(normalizeTicketUrl('http://example.com/')).toEqual({ ok: true, url: 'http://example.com/' });
  });

  it('a blank value clears the ticket', () => {
    expect(normalizeTicketUrl('   ')).toEqual({ ok: true, url: null });
  });

  it('rejects other schemes, bare words and over-long links', () => {
    expect(normalizeTicketUrl('javascript:alert(1)')).toEqual({ ok: false });
    expect(normalizeTicketUrl('ftp://example.com/x')).toEqual({ ok: false });
    expect(normalizeTicketUrl('example.com/browse/PAY-1')).toEqual({ ok: false });
    expect(normalizeTicketUrl(`https://example.com/${'a'.repeat(2048)}`)).toEqual({ ok: false });
  });
});
