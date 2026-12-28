// Запуск программы ученика (задание 16) в отдельном потоке: Python в браузере через Pyodide.
const BASE = new URL('py/', self.location.href).href; // Pyodide 0.27.7 лежит на этом же сайте
const WRAP = `
import sys, io, builtins, json
def __run(code, data):
    old_in, old_out = sys.stdin, sys.stdout
    sys.stdin, sys.stdout = io.StringIO(data), io.StringIO()
    def inp(prompt=''):
        line = sys.stdin.readline()
        if line == '':
            raise EOFError('программа просит ввод после числа 0')
        return line.rstrip('\\n')
    builtins.input = inp
    err = ''
    try:
        exec(compile(code, 'program', 'exec'), {'__name__': '__main__'})
    except SystemExit:
        pass
    except BaseException as e:
        err = type(e).__name__ + ': ' + str(e)
    out = sys.stdout.getvalue()
    sys.stdin, sys.stdout = old_in, old_out
    return json.dumps([out, err])
`;
let run;
const ready = (async () => {
  importScripts(BASE + 'pyodide.js');
  const py = await loadPyodide({ indexURL: BASE });
  py.runPython(WRAP); run = py.globals.get('__run');
  postMessage({ ready: true });
})().catch(e => postMessage({ fail: String(e) }));
onmessage = async e => { await ready; if (!run) return; const [out, err] = JSON.parse(run(e.data.code, e.data.input)); postMessage({ i: e.data.i, out, err }); };
