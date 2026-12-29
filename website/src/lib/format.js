const IN = { timeZone: 'Asia/Kolkata' };
export const rupees = n => `₹${Number(n).toLocaleString('en-IN')}`;
export const day = t => new Date(t).toLocaleDateString('en-IN', { ...IN, weekday: 'long', day: 'numeric', month: 'long' });
export const clock = t => new Date(t).toLocaleTimeString('en-IN', { ...IN, hour: 'numeric', minute: '2-digit' });
export const who = e => e.suiit_only ? 'SUIIT students only' : 'Students from any college';
export const team = e => e.team_max === 1 ? 'Solo' : e.team_min === e.team_max ? `Teams of ${e.team_max}` : `Teams of ${e.team_min} to ${e.team_max}`;
export const fee = e => { if (e.status === 'soon' && !e.fee_suiit && !e.fee_outside) return 'To be announced'; const per = e.team_max > 1 ? ' per team' : ''; if (e.suiit_only || e.fee_suiit === e.fee_outside) return e.fee_suiit ? rupees(e.fee_suiit) + per : 'Free'; const one = n => n ? rupees(n) : 'free'; return `SUIIT ${one(e.fee_suiit)}, other colleges ${one(e.fee_outside)}${per}`; };
