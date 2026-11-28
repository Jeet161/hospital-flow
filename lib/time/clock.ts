export interface Clock {
  now(): Date;
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

export class FrozenClock implements Clock {
  private currentTime: Date;

  constructor(initialTime: Date | string = new Date()) {
    this.currentTime = typeof initialTime === "string" ? new Date(initialTime) : new Date(initialTime.getTime());
  }

  now(): Date {
    return new Date(this.currentTime.getTime());
  }

  advanceMinutes(mins: number): void {
    this.currentTime = new Date(this.currentTime.getTime() + mins * 60 * 1000);
  }

  advanceSeconds(secs: number): void {
    this.currentTime = new Date(this.currentTime.getTime() + secs * 1000);
  }

  setTime(time: Date | string): void {
    this.currentTime = typeof time === "string" ? new Date(time) : new Date(time.getTime());
  }
}

export const defaultClock = new SystemClock();
