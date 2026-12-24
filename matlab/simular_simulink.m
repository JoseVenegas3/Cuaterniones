function S = simular_simulink(P)
%SIMULAR_SIMULINK Corre actitud_satelite.slx con los parámetros P.
%   S.t, S.q (escalar al final, una fila por instante), S.w, S.h, y S.q_mw y
%   S.w_mw, que son las salidas del bloque Attitude Dynamics de contraste.
m = 'actitud_satelite';
load_system(m);
in = Simulink.SimulationInput(m);
in = in.setVariable('P', P);
L = sim(in).logsout;
S.t = L.get('q').Values.Time;
fila = @(n) reshape(squeeze(L.get(n).Values.Data), [], numel(S.t))';
for n = {'q','w','h','q_mw','w_mw'}
    d = squeeze(L.get(n{1}).Values.Data);
    if size(d, 1) ~= numel(S.t), d = fila(n{1}); end
    S.(n{1}) = d;
end
S.q = S.q(:, [2 3 4 1]); S.q_mw = S.q_mw(:, [2 3 4 1]);
end
