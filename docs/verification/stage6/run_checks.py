from pathlib import Path
import subprocess,os,json,time
root=Path(__file__).resolve().parents[3]
work=root/'docs/verification/stage6-sandbox';out=root/'docs/verification/stage6'
keep={'PATH','SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','TEMP','TMP','APPDATA','LOCALAPPDATA','USERPROFILE','PROGRAMFILES','PROGRAMFILES(X86)','PROGRAMDATA','PROCESSOR_ARCHITECTURE','OS','SYSTEMDRIVE','NUMBER_OF_PROCESSORS','HOMEDRIVE','HOMEPATH'}
env={k:v for k,v in os.environ.items() if k.upper() in keep}
env.update(DATABASE_URL='postgresql://fixture:fixture@127.0.0.1:1/fixture',NEXT_TELEMETRY_DISABLED='1',CI='1')
commands=['npm.cmd audit --omit=dev --json --fetch-retries=0 --fetch-timeout=15000','npm.cmd audit --json --fetch-retries=0 --fetch-timeout=15000','npx.cmd prisma validate','npm.cmd run typecheck','npm.cmd run lint','npm.cmd test','npm.cmd run build','git diff --check']
results=[]
for i,cmd in enumerate(commands):
 start=time.time()
 with (out/f'final-command-{i}.log').open('w',encoding='utf8') as log:
  result=subprocess.run(cmd,shell=True,cwd=root if i==7 else work,env=None if i==7 else env,stdout=log,stderr=subprocess.STDOUT)
 results.append(dict(command=cmd,exitCode=result.returncode,seconds=round(time.time()-start,2),log=f'final-command-{i}.log'))
 (out/'final-results.json').write_text(json.dumps(results,indent=2))
 print(cmd,'EXIT_CODE='+str(result.returncode),flush=True)
