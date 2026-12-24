function S = simular_adcs_simulink(P)
%SIMULAR_ADCS_SIMULINK Corre adcs_completo.slx. Devuelve lo mismo que simular_adcs.
revisar_adcs(P);
m = 'adcs_completo'; load_system(m);
in = Simulink.SimulationInput(m); in = in.setVariable('P', P);
L = sim(in).logsout;
S.t = L.get('q_est').Values.Time;
for n = {'q','w','h','q_est','beta_est','sigma','q_triad','q_q'}
    v = L.get(n{1}).Values; d = squeeze(v.Data);
    if size(d, 1) ~= numel(v.Time), d = d'; end
    S.(n{1}) = d(ismembertol(v.Time, S.t, 1e-9), :);
end
S.q = S.q(:, [2 3 4 1]);                  % la planta usa el orden de MathWorks
end
