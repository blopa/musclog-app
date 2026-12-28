import {
  cleanCustomHeaders,
  customHeadersFetch,
  findCustomHeaderProblem,
  parseCustomHeaders,
  serializeCustomHeaders,
} from '@/utils/customHeaders';

describe('customHeaders', () => {
  it('drops empty rows and trims the rest', () => {
    expect(
      cleanCustomHeaders([
        { name: ' A ', value: ' 1 ' },
        { name: '', value: '' },
        { name: '  ', value: '  ' },
      ])
    ).toEqual([{ name: 'A', value: '1' }]);
  });

  it.each([
    [[{ name: 'X Y', value: '1' }], 'name'],
    [[{ name: 'X:Y', value: '1' }], 'name'],
    [[{ name: '', value: '1' }], 'name'],
    [[{ name: 'Host', value: 'x' }], 'reserved'],
    [[{ name: 'content-type', value: 'x' }], 'reserved'],
    [
      [
        { name: 'X-Key', value: '1' },
        { name: 'x-key', value: '2' },
      ],
      'repeated',
    ],
    [[{ name: 'X-Key', value: '' }], 'value'],
    [[{ name: 'X-Key', value: 'café' }], 'value'],
    [[{ name: 'X-Key', value: 'a\nb' }], 'value'],
  ])('reports the problem for %j', (headers, problem) => {
    expect(findCustomHeaderProblem(headers)).toBe(problem);
  });

  it('reports no problem for valid headers', () => {
    expect(findCustomHeaderProblem([{ name: 'CF-Access-Client-Id', value: 'abc.def' }])).toBeNull();
  });

  it('serializes nothing to an empty string', () => {
    expect(serializeCustomHeaders([{ name: '', value: '' }])).toBe('');
  });

  it('round-trips through serialize and parse', () => {
    const headers = [{ name: 'A', value: '1' }];

    expect(parseCustomHeaders(serializeCustomHeaders(headers))).toEqual(headers);
  });

  it('returns an empty list for garbage', () => {
    expect(parseCustomHeaders('not json')).toEqual([]);
    expect(parseCustomHeaders('{"a":1}')).toEqual([]);
  });

  it('drops invalid entries when parsing', () => {
    const stored = JSON.stringify([
      { name: 'Good', value: '1' },
      { name: 'Host', value: 'x' },
      { name: 'good', value: '2' },
      { name: 'Bad Name', value: '1' },
      { name: 'Num', value: 3 },
      null,
    ]);

    expect(parseCustomHeaders(stored)).toEqual([{ name: 'Good', value: '1' }]);
  });

  it('leaves the client on its own fetch without headers', () => {
    expect(customHeadersFetch(undefined)).toBeUndefined();
    expect(customHeadersFetch([])).toBeUndefined();
  });

  it('adds the headers to each request and replaces one the client also sends', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({} as Response);

    await customHeadersFetch([
      { name: 'X-Team', value: 'gym' },
      { name: 'authorization', value: 'Basic abc' },
    ])?.('http://server/v1/models', {
      method: 'POST',
      headers: new Headers({ Authorization: 'Bearer ollama', 'Content-Type': 'application/json' }),
    });

    const sent = fetchSpy.mock.calls[0][1];
    const headers = new Headers(sent?.headers);
    expect(sent?.method).toBe('POST');
    expect(headers.get('x-team')).toBe('gym');
    expect(headers.get('authorization')).toBe('Basic abc');
    expect(headers.get('content-type')).toBe('application/json');

    fetchSpy.mockRestore();
  });

  it('composes custom headers with a custom baseFetch', async () => {
    const baseFetch = jest.fn().mockResolvedValue({ ok: true } as Response);
    expect(customHeadersFetch(undefined, baseFetch)).toBe(baseFetch);
    expect(customHeadersFetch([], baseFetch)).toBe(baseFetch);

    const fetchSpy = jest.spyOn(global, 'fetch');
    await customHeadersFetch([{ name: 'X-Team', value: 'gym' }], baseFetch)?.(
      'https://gateway.example/v1/chat',
      {
        method: 'POST',
        headers: new Headers({ 'Content-Type': 'application/json' }),
        body: '{"ok":true}',
      }
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(baseFetch).toHaveBeenCalledTimes(1);
    const [url, init] = baseFetch.mock.calls[0];
    expect(url).toBe('https://gateway.example/v1/chat');
    expect(init?.body).toBe('{"ok":true}');
    const headers = new Headers(init?.headers);
    expect(headers.get('x-team')).toBe('gym');
    expect(headers.get('content-type')).toBe('application/json');

    fetchSpy.mockRestore();
  });
});
