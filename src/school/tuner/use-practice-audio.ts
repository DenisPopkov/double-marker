import { useEffect, useRef, useState } from 'react';
import { describeError, micUnavailable, Session } from './audio';
import { demonstration, isDemo, reference, type Recording } from './source';
import { type Settings } from './settings';
import { type Frame } from './pitch';

type Activity = 'idle' | 'asking' | 'live' | 'decoding' | 'replay' | 'goal' | 'start';
const idleLive = { frames: [] as Frame[], time: 0 };
export function usePracticeAudio() {
  const session = useRef<Session | null>(null);
  const [activity, setActivity] = useState<Activity>('idle');
  const [take, setTake] = useState<Recording | null>(null);
  const [notice, announce] = useState('');
  const [error, fail] = useState('');
  const [problem, setProblem] = useState('');
  const [cursor, seek] = useState(0);
  const [live, setLive] = useState(idleLive);
  function stop() {
    const job = session.current;
    session.current = null;
    job?.cancel();
    setActivity('idle');
    setLive(idleLive);
  }
  function begin(next: Activity) {
    stop();
    fail('');
    announce('');
    setActivity(next);
    const job = new Session();
    session.current = job;
    return job;
  }
  function complete(job: Session, recording?: Recording | null) {
    if (session.current !== job) return;
    stop();
    if (recording) {
      setTake(recording);
      seek(0);
    }
  }
  function rejected(job: Session, err: unknown) {
    if (session.current !== job) return;
    stop();
    fail(describeError(err));
  }
  function microphone() {
    if (activity === 'live') {
      session.current?.finish();
      return;
    }
    if (activity === 'asking') {
      stop();
      return;
    }
    const job = begin('asking');
    void job
      .record(
        () => {
          if (job !== session.current) return;
          setTake(null);
          seek(0);
          setActivity('live');
        },
        (frames, time) => {
          if (job === session.current) setLive({ frames, time });
        },
        (next, message) => {
          if (job !== session.current) return;
          complete(job, next);
          if (message) announce(message);
          if (!next) fail('Микрофон не успел получить звук. Попробуйте ещё раз.');
        },
      )
      .catch((e) => rejected(job, e));
  }
  function load(file: File) {
    const job = begin('decoding');
    void job
      .decode(file)
      .then((recording) => complete(job, recording))
      .catch((e) => rejected(job, e));
  }
  function demo(s: Settings, mistake: boolean) {
    stop();
    fail('');
    announce('');
    seek(0);
    setTake(demonstration(s, mistake));
  }
  function reset() {
    stop();
    seek(0);
    fail('');
    announce('');
    setTake(null);
  }
  function change(next: Settings) {
    if (activity === 'live') session.current?.finish();
    else stop();
    fail('');
    announce('');
    seek(0);
    if (take && isDemo(take.source)) setTake(demonstration(next, take.source === 'mistake'));
  }
  function replay(at = cursor) {
    if (!take || take.pcm.length / take.rate < 0.04) return;
    const job = begin('replay');
    void job
      .play(take, at, seek, () => {
        if (session.current === job) {
          complete(job);
          seek(0);
        }
      })
      .catch((e) => rejected(job, e));
  }
  function listen(which: 'goal' | 'start', hz: number) {
    if (activity === which) {
      stop();
      return;
    }
    const job = begin(which);
    void job
      .play(
        reference(hz),
        0,
        () => {},
        () => complete(job),
      )
      .catch((e) => rejected(job, e));
  }
  useEffect(() => {
    setProblem(micUnavailable());
    const suspend = () => {
      if (!session.current) return;
      session.current.finish('Вкладка скрыта. Микрофон остановлен.');
      stop();
    };
    const hidden = () => {
      if (document.hidden) suspend();
    };
    window.addEventListener('pagehide', suspend);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', suspend);
      session.current?.cancel();
      session.current = null;
    };
  }, []);
  const recording = activity === 'asking' || activity === 'live';
  const busy = recording || activity === 'decoding';
  const duration = take ? take.pcm.length / take.rate : 0;
  return {
    take,
    frames: activity === 'live' ? live.frames : (take?.frames ?? idleLive.frames),
    activity,
    busy,
    recording,
    problem,
    error,
    notice,
    cursor,
    duration,
    elapsed: live.time,
    microphone,
    load,
    demo,
    listen,
    replay,
    seek,
    stop,
    reset,
    change,
  };
}
export type PracticeAudio = ReturnType<typeof usePracticeAudio>;
