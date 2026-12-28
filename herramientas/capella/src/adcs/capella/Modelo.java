package adcs.capella;

import static org.polarsys.capella.core.data.pa.PhysicalComponentNature.*;

import java.util.*;
import org.polarsys.capella.core.data.capellacommon.*;
import org.polarsys.capella.core.data.capellacore.*;
import org.polarsys.capella.core.data.capellamodeller.SystemEngineering;
import org.polarsys.capella.core.data.cs.*;
import org.polarsys.capella.core.data.ctx.*;
import org.polarsys.capella.core.data.fa.*;
import org.polarsys.capella.core.data.interaction.*;
import org.polarsys.capella.core.data.la.*;
import org.polarsys.capella.core.data.oa.*;
import org.polarsys.capella.core.data.pa.*;
import org.polarsys.capella.core.model.helpers.SystemEngineeringExt;

/** El ADCS del CubeSat de este repositorio, capa por capa. Este archivo es la descripción completa del modelo. */
final class Modelo {
  final Armar x = new Armar();
  final OperationalAnalysis oa;
  final SystemAnalysis sa;
  final LogicalArchitecture la;
  final PhysicalArchitecture pa;
  final List<AbstractFunction> fOA = new ArrayList<>(), fSA = new ArrayList<>(), fLA = new ArrayList<>(), fPA = new ArrayList<>();
  Mission mision;
  OperationalCapability necesidad;
  Region modos;
  Scenario foto;
  final List<FunctionalChain> cadenasSA = new ArrayList<>(), cadenasLA = new ArrayList<>(), cadenasPA = new ArrayList<>();

  Modelo(SystemEngineering s) {
    oa = SystemEngineeringExt.getOperationalAnalysis(s);
    sa = SystemEngineeringExt.getSystemAnalysis(s);
    la = SystemEngineeringExt.getLogicalArchitecture(s);
    pa = SystemEngineeringExt.getPhysicalArchitecture(s);
  }

  // Funciones de SA y LA que se citan desde otra capa
  private AbstractFunction elegir, planificar, entregar, usar;
  private AbstractFunction ambiente, girar, pedir, energia, medir, estimar, decidir, calcular, aplicar;
  private Component centro, sAmbiente, sCuerpo, sTierra, sEnergia, sistema;
  private Capability frenar, apuntar, protegerse;
  private FunctionalChain cFrenar, cApuntar, cProteger;

  void armar() {
    operacional();
    sistema();
    logica();
    fisica();
  }

  private AbstractFunction f(List<AbstractFunction> lista, BlockArchitecture capa, String nombre, String que, AbstractFunction arriba) {
    AbstractFunction n = x.funcion(capa, nombre, "<p>" + que + "</p>");
    if (arriba != null) x.realiza(n, arriba);
    lista.add(n);
    return n;
  }

  /** ¿Qué necesitan los usuarios? Aquí todavía no se habla de satélites. */
  private void operacional() {
    elegir = f(fOA, oa, "Elegir el lugar", "Decidir de qué lugar se necesita una imagen.", null);
    planificar = f(fOA, oa, "Planificar la toma", "Buscar cuándo se puede obtener la imagen.", null);
    entregar = f(fOA, oa, "Obtener la imagen", "Conseguir la imagen del lugar pedido.", null);
    usar = f(fOA, oa, "Usar la imagen", "Sacar conclusiones a partir de la imagen.", null);
    Component usuario = x.componente(oa.getOwnedEntityPkg(), "Usuario de las imágenes", "", true);
    centro = x.componente(oa.getOwnedEntityPkg(), "Centro de operaciones", "", true);
    x.asignar(usuario, elegir, usar);
    x.asignar(centro, planificar, entregar);
    FunctionalExchange a = x.pasa(elegir, planificar, "lugar pedido"), b = x.pasa(planificar, entregar, "plan"), c = x.pasa(entregar, usar, "imagen");
    x.medio(oa, usuario, centro, "pedido", a);
    x.medio(oa, centro, usuario, "entrega", c);
    necesidad = OaFactory.eINSTANCE.createOperationalCapability("Obtener una imagen de Santiago");
    ((OperationalCapabilityPkg) oa.getOwnedAbstractCapabilityPkg()).getOwnedOperationalCapabilities().add(necesidad);
    for (Component e : List.of(usuario, centro)) {
      EntityOperationalCapabilityInvolvement i = OaFactory.eINSTANCE.createEntityOperationalCapabilityInvolvement();
      i.setInvolved((InvolvedElement) e);
      necesidad.getOwnedEntityOperationalCapabilityInvolvements().add(i);
    }
    x.cadena(necesidad, "Del pedido a la imagen", "", a, b, c);
  }

  /** ¿Qué debe hacer el sistema? El sistema es el ADCS; lo demás son actores. */
  private void sistema() {
    ambiente = f(fSA, sa, "Dar referencias y perturbar", "El Sol, las estrellas y el campo magnético sirven para orientarse. La gravedad y el campo también empujan.", null);
    girar = f(fSA, sa, "Girar", "Dinámica de actitud: el cuerpo responde a la suma de los torques.", null);
    pedir = f(fSA, sa, "Pedir la foto", "Enviar las coordenadas del lugar.", planificar);
    energia = f(fSA, sa, "Entregar energía", "Alimentar los actuadores.", null);
    medir = f(fSA, sa, "Medir", "Medir el giro y las direcciones de referencia, en ejes del cuerpo.", null);
    estimar = f(fSA, sa, "Estimar la actitud", "Combinar mediciones con ruido en una sola estimación.", null);
    decidir = f(fSA, sa, "Decidir el modo", "Elegir hacia dónde apuntar y reconocer cuándo algo anda mal.", entregar);
    calcular = f(fSA, sa, "Calcular el torque", "Pasar del error de actitud al torque necesario.", null);
    aplicar = f(fSA, sa, "Aplicar el torque", "Producir el torque pedido, dentro de los límites de los equipos.", null);

    SystemComponentPkg k = sa.getOwnedSystemComponentPkg();
    sistema = sa.getSystem();
    sistema.setName("ADCS");
    sistema.setDescription("<p>Subsistema de determinación y control de actitud.</p>");
    x.partes.put(sistema, sistema.getRepresentingParts().get(0));
    x.partes.get(sistema).setName("ADCS");
    sAmbiente = x.componente(k, "Ambiente espacial", "", true);
    sCuerpo = x.componente(k, "Cuerpo del satélite", "CubeSat 6U ideal.", true);
    sTierra = x.componente(k, "Segmento terreno", "", true);
    sEnergia = x.componente(k, "Subsistema de energía", "", true);
    x.realiza(sTierra, centro);
    x.asignar(sistema, medir, estimar, decidir, calcular, aplicar);
    x.asignar(sAmbiente, ambiente);
    x.asignar(sCuerpo, girar);
    x.asignar(sTierra, pedir);
    x.asignar(sEnergia, energia);

    FunctionalExchange ref = x.pasa(ambiente, medir, "Sol, estrellas y campo"), empuje = x.pasa(ambiente, girar, "torques de perturbación");
    FunctionalExchange giro = x.pasa(girar, medir, "giro y orientación"), directo = x.pasa(medir, calcular, "giro y campo medidos");
    FunctionalExchange med = x.pasa(medir, estimar, "mediciones"), est = x.pasa(estimar, calcular, "actitud y giro estimados");
    FunctionalExchange estM = x.pasa(estimar, decidir, "actitud estimada"), sitio = x.pasa(pedir, decidir, "coordenadas");
    FunctionalExchange deseada = x.pasa(decidir, calcular, "modo y actitud deseada"), orden = x.pasa(calcular, aplicar, "torque y dipolo pedidos");
    FunctionalExchange torque = x.pasa(aplicar, girar, "torque"), watts = x.pasa(energia, aplicar, "energía");
    x.pasa(medir, decidir, "giro medido");
    x.pasa(aplicar, calcular, "momento acumulado");
    x.trazar(sa);
    cSA = x.conectar(sa, Map.of());

    CapabilityPkg cp = (CapabilityPkg) sa.getOwnedAbstractCapabilityPkg();
    mision = CtxFactory.eINSTANCE.createMission("Observar la Tierra");
    sa.getOwnedMissionPkg().getOwnedMissions().add(mision);
    frenar = capacidad(cp, "Estabilizar el satélite", "Frenar el giro que deja el despliegue.", sAmbiente, sCuerpo, sEnergia);
    apuntar = capacidad(cp, "Apuntar la cámara", "Mantener la cámara hacia el lugar pedido durante la pasada.", sAmbiente, sCuerpo, sTierra, sEnergia);
    protegerse = capacidad(cp, "Protegerse de una falla", "Notar que el apuntamiento no se cumple y pasar a un modo simple.", sAmbiente, sCuerpo, sEnergia);
    for (Component a : List.of(sistema, sAmbiente, sCuerpo, sTierra, sEnergia)) {
      MissionInvolvement i = CtxFactory.eINSTANCE.createMissionInvolvement();
      i.setInvolved((SystemComponent) a);
      mision.getOwnedMissionInvolvements().add(i);
    }
    x.realiza(apuntar, necesidad);
    cFrenar = x.cadena(frenar, "Frenar el giro", "", ref, directo, orden, torque);
    cApuntar = x.cadena(apuntar, "Del pedido al giro", "", sitio, deseada, orden, torque);
    cProteger = x.cadena(protegerse, "Notar el error", "", med, estM, deseada, orden);
    cadenasSA.addAll(List.of(cFrenar, cApuntar, cProteger));

    x.requisito(sa, "R1", "Frenar a tiempo", "Desde unos 10 °/s, bajar a menos de 0,5 °/s en 3 h o menos.", 3, "frenado", List.of(calcular, aplicar));
    x.requisito(sa, "R2", "Girar rápido", "Girar 120° y quedar a menos de 1° del objetivo en 40 s o menos.", 40, "maniobra", List.of(calcular, aplicar));
    x.requisito(sa, "R3", "No saturar las ruedas", "Durante la misión, ninguna rueda debe acumular más de 30 mN·m·s.", 30, "mision", List.of(calcular, aplicar));
    x.requisito(sa, "R4", "Apuntar la cámara", "Al pasar sobre Santiago, el centro de la foto debe quedar a 1 km o menos del lugar pedido.", 1, "mision", List.of(estimar, decidir, calcular, aplicar));
    x.requisito(sa, "R5", "Conocer la actitud", "En régimen, el error RMS de la estimación debe ser de 0,05° o menos.", 0.05, "mision", List.of(medir, estimar));
    x.requisito(sa, "R6", "Protegerse solo", "Si falla una rueda, pasar a modo seguro en 10 min o menos.", 10, "mision, falla de la rueda y", List.of(decidir));
  }

  private Capability capacidad(CapabilityPkg cp, String nombre, String que, Component... actores) {
    Capability c = CtxFactory.eINSTANCE.createCapability(nombre);
    c.setDescription("<p>" + que + "</p>");
    cp.getOwnedCapabilities().add(c);
    CapabilityExploitation e = CtxFactory.eINSTANCE.createCapabilityExploitation();
    e.setCapability(c);
    mision.getOwnedCapabilityExploitations().add(e);
    List<Component> todos = new ArrayList<>(List.of(actores));
    todos.add(0, sistema);
    for (Component a : todos) {
      CapabilityInvolvement i = CtxFactory.eINSTANCE.createCapabilityInvolvement();
      i.setInvolved((SystemComponent) a);
      c.getOwnedCapabilityInvolvements().add(i);
    }
    return c;
  }

  // ---- De la capa lógica a la física se copian funciones e intercambios, uno a uno.
  private final Map<AbstractFunction, AbstractFunction> copia = new LinkedHashMap<>();
  private final Map<FunctionalExchange, FunctionalExchange> copiaI = new LinkedHashMap<>();
  private final Map<Component, Component> baja = new LinkedHashMap<>();
  private Map<List<Component>, ComponentExchange> cSA, cLA;

  /** ¿Cómo funcionará, sin elegir equipos? Son los mismos bloques de mision_completa.slx. */
  private void logica() {
    AbstractFunction amb = f(fLA, la, "Dar referencias y perturbar", "Bloque «Entorno» de mision_completa.slx.", ambiente);
    AbstractFunction gir = f(fLA, la, "Girar", "Bloques «Dinámica» y «Cinemática» de mision_completa.slx.", girar);
    AbstractFunction ped = f(fLA, la, "Pedir la foto", "Enviar las coordenadas del lugar.", pedir);
    AbstractFunction ene = f(fLA, la, "Entregar energía", "Alimentar los actuadores.", energia);
    AbstractFunction mGiro = f(fLA, la, "Medir el giro", "Rápido, pero con un sesgo que deriva.", medir);
    AbstractFunction mCampo = f(fLA, la, "Medir el campo magnético", "Siempre disponible y poco preciso.", medir);
    AbstractFunction mSol = f(fLA, la, "Medir la dirección del Sol", "No sirve en la sombra.", medir);
    AbstractFunction mEst = f(fLA, la, "Medir la actitud con estrellas", "Muy preciso. Falla si gira rápido o si lo encandilan.", medir);
    AbstractFunction filtro = f(fLA, la, "Estimar actitud y sesgo", "Filtro MEKF; arranca con el método q.", estimar);
    AbstractFunction modo = f(fLA, la, "Elegir el modo", "Aplica la máquina de modos y vigila el error.", decidir);
    AbstractFunction refe = f(fLA, la, "Generar la referencia", "Actitud, velocidad y aceleración deseadas.", decidir);
    AbstractFunction tRue = f(fLA, la, "Calcular el torque de las ruedas", "Control proporcional y derivativo, con el error de cuaternión.", calcular);
    AbstractFunction dip = f(fLA, la, "Calcular el dipolo", "Frena el giro inicial y descarga las ruedas.", calcular);
    AbstractFunction aRue = f(fLA, la, "Aplicar torque con las ruedas", "Intercambia momento angular con el cuerpo.", aplicar);
    AbstractFunction aMag = f(fLA, la, "Aplicar torque magnético", "Solo perpendicular al campo.", aplicar);

    LogicalComponentPkg k = la.getOwnedLogicalComponentPkg();
    Component sis = la.getSystem();
    sis.setName("ADCS");
    x.partes.put(sis, sis.getRepresentingParts().get(0));
    x.partes.get(sis).setName("ADCS");
    if (sis.getRealizedComponents().isEmpty()) x.realiza(sis, sistema);
    Component a = actorLA(k, sAmbiente), c = actorLA(k, sCuerpo), t = actorLA(k, sTierra), e = actorLA(k, sEnergia);
    Component sen = x.componente(sis, "Sensado", "<p>Bloque «Sensores».</p>", false), es = x.componente(sis, "Estimador", "<p>Parte del bloque «Software de vuelo».</p>", false);
    Component sup = x.componente(sis, "Supervisor", "<p>Parte del bloque «Software de vuelo».</p>", false), con = x.componente(sis, "Controlador", "<p>Parte del bloque «Software de vuelo».</p>", false);
    Component act = x.componente(sis, "Actuación", "<p>Bloque «Actuadores».</p>", false);
    x.asignar(a, amb); x.asignar(c, gir); x.asignar(t, ped); x.asignar(e, ene);
    x.asignar(sen, mGiro, mCampo, mSol, mEst); x.asignar(es, filtro); x.asignar(sup, modo, refe);
    x.asignar(con, tRue, dip); x.asignar(act, aRue, aMag);

    FunctionalExchange campo = x.pasa(amb, mCampo, "campo magnético"), sol = x.pasa(amb, mSol, "luz del Sol"), cielo = x.pasa(amb, mEst, "estrellas");
    FunctionalExchange empuje = x.pasa(amb, gir, "torques de perturbación"), giro = x.pasa(gir, mGiro, "giro"), ori = x.pasa(gir, mEst, "orientación");
    FunctionalExchange wm = x.pasa(mGiro, filtro, "giro medido"), bm = x.pasa(mCampo, filtro, "campo medido"), sm = x.pasa(mSol, filtro, "Sol medido"), qm = x.pasa(mEst, filtro, "actitud medida");
    FunctionalExchange wd = x.pasa(mGiro, dip, "giro medido"), bd = x.pasa(mCampo, dip, "campo medido"), wModo = x.pasa(mGiro, modo, "giro medido");
    FunctionalExchange qe = x.pasa(filtro, tRue, "actitud y giro estimados"), qv = x.pasa(filtro, modo, "actitud estimada"), sitio = x.pasa(ped, refe, "coordenadas");
    FunctionalExchange mr = x.pasa(modo, refe, "modo"), md = x.pasa(modo, dip, "modo"), rr = x.pasa(refe, tRue, "actitud deseada"), rv = x.pasa(refe, modo, "actitud deseada");
    FunctionalExchange lp = x.pasa(tRue, aRue, "torque pedido"), mt = x.pasa(dip, tRue, "dipolo pedido"), mp = x.pasa(dip, aMag, "dipolo pedido"), hr = x.pasa(aRue, dip, "momento acumulado");
    FunctionalExchange l1 = x.pasa(aRue, gir, "torque de las ruedas"), l2 = x.pasa(aMag, gir, "torque magnético"), w1 = x.pasa(ene, aRue, "energía"), w2 = x.pasa(ene, aMag, "energía");
    cLA = x.conectar(la, Map.of(
        "Ambiente espacial > Sensado", "referencias", "Cuerpo del satélite > Sensado", "movimiento", "Sensado > Estimador", "mediciones",
        "Sensado > Controlador", "giro y campo medidos", "Controlador > Actuación", "órdenes", "Actuación > Cuerpo del satélite", "torque",
        "Subsistema de energía > Actuación", "energía", "Supervisor > Controlador", "modo y referencia"));
    x.trazar(la);
    cLA.forEach((par, ce) -> {
      ComponentExchange sube = cSA.get(List.of(x.arriba.getOrDefault(par.get(0), sistema), x.arriba.getOrDefault(par.get(1), sistema)));
      if (sube != null) x.realiza(ce, sube);
    });

    CapabilityRealizationPkg cp = (CapabilityRealizationPkg) la.getOwnedAbstractCapabilityPkg();
    CapabilityRealization f1 = realizacion(cp, frenar, sen, con, act, a, c), f2 = realizacion(cp, apuntar, sen, es, sup, con, act, a, c, t), f3 = realizacion(cp, protegerse, sen, es, sup, con, act, a, c);
    FunctionalChain c1 = x.cadena(f1, "Frenar el giro", "", campo, bd, mp, l2);
    FunctionalChain c2 = x.cadena(f2, "Del pedido al giro", "", sitio, rr, lp, l1);
    FunctionalChain c3 = x.cadena(f3, "Notar el error", "", ori, qm, qv, md, mp);
    x.realiza(c1, cFrenar); x.realiza(c2, cApuntar); x.realiza(c3, cProteger);
    cadenasLA.addAll(List.of(c1, c2, c3));
    foto = x.escenario(f2, "Apuntar la cámara", List.of(t, sup, es, con, act, c, sen), sitio, rr, qe, lp, l1, ori, qm);

    // Máquina de modos: la misma de web/js/nucleo/mision.js y software_mision.m
    StateMachine m = sis.getOwnedStateMachines().isEmpty() ? CapellacommonFactory.eINSTANCE.createStateMachine() : sis.getOwnedStateMachines().get(0);
    m.setName("Modos de vuelo");
    if (m.eContainer() == null) sis.getOwnedStateMachines().add(m);
    modos = m.getOwnedRegions().isEmpty() ? CapellacommonFactory.eINSTANCE.createRegion("Modos") : m.getOwnedRegions().get(0);
    if (modos.eContainer() == null) m.getOwnedRegions().add(modos);
    InitialPseudoState ini = CapellacommonFactory.eINSTANCE.createInitialPseudoState("Despliegue");
    modos.getOwnedStates().add(ini);
    Mode fr = x.modo(modos, "Frenado", "<p>Magnetorques contra el giro.</p>"), so = x.modo(modos, "Paneles al Sol", "<p>El modo de espera.</p>");
    Mode fo = x.modo(modos, "Foto", "<p>La cámara sigue a Santiago.</p>"), se = x.modo(modos, "Seguro", "<p>Solo magnetorques. En la simulación no tiene salida: haría falta una orden desde tierra.</p>");
    x.transicion(modos, ini, fr, null);
    x.transicion(modos, fr, so, "giro < 0,5 °/s y hay Sol");
    x.transicion(modos, so, fo, "Santiago sobre el horizonte");
    x.transicion(modos, fo, so, "Santiago bajo el horizonte");
    x.transicion(modos, so, se, "error > 10° por 1 min");
    x.transicion(modos, fo, se, "error > 10° por 1 min");
    for (AbstractFunction g : List.of(tRue, refe, filtro, aRue)) g.getAvailableInStates().addAll(List.of(so, fo));

    for (AbstractFunction g : List.copyOf(fLA)) copia.put(g, null);
    for (FunctionalExchange i : List.of(campo, sol, cielo, empuje, giro, ori, wm, bm, sm, qm, wd, bd, wModo, qe, qv, sitio, mr, md, rr, rv, lp, mp, hr, mt, l1, l2, w1, w2)) copiaI.put(i, null);
    cadenasBase = List.of(List.of(campo, bd, mp, l2), List.of(sitio, rr, lp, l1), List.of(ori, qm, qv, md, mp));
    capacidadesLA = List.of(f1, f2, f3);
    fun = Map.ofEntries(Map.entry("giro", mGiro), Map.entry("campo", mCampo), Map.entry("sol", mSol), Map.entry("estrellas", mEst), Map.entry("filtro", filtro), Map.entry("modo", modo),
        Map.entry("ref", refe), Map.entry("torque", tRue), Map.entry("dipolo", dip), Map.entry("ruedas", aRue), Map.entry("magneto", aMag), Map.entry("amb", amb), Map.entry("girar", gir), Map.entry("pedir", ped), Map.entry("energia", ene));
    comp = Map.of("amb", a, "cuerpo", c, "tierra", t, "energia", e, "sensado", sen, "estimador", es, "supervisor", sup, "controlador", con, "actuacion", act);
  }

  private List<List<FunctionalExchange>> cadenasBase;
  private List<CapabilityRealization> capacidadesLA;
  private Map<String, AbstractFunction> fun;
  private Map<String, Component> comp;

  private Component actorLA(LogicalComponentPkg k, Component deSA) {
    Component c = x.componente(k, deSA.getName(), "", true);
    x.realiza(c, deSA);
    return c;
  }

  private CapabilityRealization realizacion(CapabilityRealizationPkg cp, AbstractCapability arriba, Component... quienes) {
    CapabilityRealization c = LaFactory.eINSTANCE.createCapabilityRealization(arriba.getName());
    c.setDescription(arriba.getDescription());
    cp.getOwnedCapabilityRealizations().add(c);
    x.realiza(c, arriba);
    for (Component q : quienes) {
      CapabilityRealizationInvolvement i = CapellacommonFactory.eINSTANCE.createCapabilityRealizationInvolvement();
      i.setInvolved((InvolvedElement) q);
      c.getOwnedCapabilityRealizationInvolvements().add(i);
    }
    return c;
  }

  /** ¿Con qué se construye? Equipos, software desplegado sobre ellos y cables. */
  private void fisica() {
    copia.replaceAll((g, n) -> f(fPA, pa, g.getName(), g.getDescription().replaceAll("</?p>", ""), g));
    copiaI.replaceAll((i, n) -> {
      FunctionalExchange j = x.pasa(copia.get(org.polarsys.capella.core.model.helpers.FunctionalExchangeExt.getSourceFunction(i)),
          copia.get(org.polarsys.capella.core.model.helpers.FunctionalExchangeExt.getTargetFunction(i)), i.getName());
      x.realiza(j, i);
      return j;
    });
    PhysicalComponentPkg k = pa.getOwnedPhysicalComponentPkg();
    PhysicalComponent sis = (PhysicalComponent) pa.getSystem();
    sis.setName("ADCS");
    x.partes.put(sis, sis.getRepresentingParts().get(0));
    x.partes.get(sis).setName("ADCS");
    if (sis.getRealizedComponents().isEmpty()) x.realiza(sis, la.getSystem());

    PhysicalComponent amb = actorPA(k, "amb"), cue = actorPA(k, "cuerpo"), tie = actorPA(k, "tierra"), ene = actorPA(k, "energia");
    x.asignar(amb, p("amb")); x.asignar(cue, p("girar")); x.asignar(tie, p("pedir")); x.asignar(ene, p("energia"));

    PhysicalComponent obc = equipo(sis, "Computador de a bordo", "Corre el software una vez por segundo.");
    PhysicalComponent gir = equipo(sis, "Giróscopo", "Mide la velocidad angular."), mag = equipo(sis, "Magnetómetro", "Mide el campo magnético.");
    PhysicalComponent sol = equipo(sis, "Sensor de Sol", "Mide la dirección del Sol."), est = equipo(sis, "Rastreador de estrellas", "Mide la actitud completa.");
    PhysicalComponent rue = equipo(sis, "Ruedas de reacción", "Tres ruedas, una por eje."), mtq = equipo(sis, "Magnetorques", "Tres bobinas, una por eje.");

    PhysicalComponent sEst = programa(sis, obc, "Software de estimación", "estimador", "filtro"), sSup = programa(sis, obc, "Software de supervisión", "supervisor", "modo", "ref");
    PhysicalComponent sCon = programa(sis, obc, "Software de control", "controlador", "torque", "dipolo");
    PhysicalComponent iGir = programa(sis, gir, "Medición de giro", "sensado", "giro"), iMag = programa(sis, mag, "Medición de campo", "sensado", "campo");
    PhysicalComponent iSol = programa(sis, sol, "Medición de Sol", "sensado", "sol"), iEst = programa(sis, est, "Medición de estrellas", "sensado", "estrellas");
    PhysicalComponent iRue = programa(sis, rue, "Mando de las ruedas", "actuacion", "ruedas"), iMtq = programa(sis, mtq, "Mando de los magnetorques", "actuacion", "magneto");

    Map<List<Component>, ComponentExchange> cPA = x.conectar(pa, Map.of("Software de supervisión > Software de control", "modo y referencia"));
    cPA.forEach((par, ce) -> {
      ComponentExchange arriba = cLA.get(List.of(par.get(0).getRealizedComponents().get(0), par.get(1).getRealizedComponents().get(0)));
      if (arriba != null) x.realiza(ce, arriba);
    });
    Map<PhysicalComponent, List<PhysicalComponent>> dentro = Map.of(obc, List.of(sEst, sSup, sCon), gir, List.of(iGir), mag, List.of(iMag), sol, List.of(iSol), est, List.of(iEst), rue, List.of(iRue), mtq, List.of(iMtq));
    Map<PhysicalComponent, String> nombres = Map.of(gir, "del giróscopo", mag, "del magnetómetro", sol, "del sensor de Sol", est, "del rastreador de estrellas", rue, "de las ruedas", mtq, "de los magnetorques");
    for (PhysicalComponent q : List.of(gir, mag, sol, est, rue, mtq)) {
      List<ComponentExchange> lleva = new ArrayList<>();
      cPA.forEach((par, ce) -> {
        boolean ida = dentro.get(q).contains(par.get(0)) && dentro.get(obc).contains(par.get(1)), vuelta = dentro.get(obc).contains(par.get(0)) && dentro.get(q).contains(par.get(1));
        if (ida || vuelta) lleva.add(ce);
      });
      x.enlace(q, obc, "datos " + nombres.get(q), sis, lleva);
    }

    CapabilityRealizationPkg cp = (CapabilityRealizationPkg) pa.getOwnedAbstractCapabilityPkg();
    List<Component[]> quienes = List.of(new Component[] {iGir, iMag, sCon, iMtq, amb, cue}, new Component[] {iGir, iMag, iSol, iEst, sEst, sSup, sCon, iRue, iMtq, amb, cue, tie}, new Component[] {iGir, iEst, sEst, sSup, sCon, iMtq, amb, cue});
    for (int i = 0; i < 3; i++) {
      CapabilityRealization c = realizacion(cp, capacidadesLA.get(i), quienes.get(i));
      FunctionalChain n = x.cadena(c, cadenasLA.get(i).getName(), "", cadenasBase.get(i).stream().map(copiaI::get).toArray(FunctionalExchange[]::new));
      x.realiza(n, cadenasLA.get(i));
      cadenasPA.add(n);
    }

    // Los valores vienen de web/escenarios.json; pruebas/capella.prueba.mjs revisa que sigan iguales.
    x.dato(cue, "J del eje x (kg·m²)", 0.0833333333, "satelite.J.0");
    x.dato(cue, "J del eje y (kg·m²)", 0.1083333333, "satelite.J.1");
    x.dato(cue, "J del eje z (kg·m²)", 0.0416666667, "satelite.J.2");
    x.dato(rue, "torque máximo por rueda (N·m)", 0.002, "satelite.torqueMaxRueda");
    x.dato(rue, "momento máximo por rueda (N·m·s)", 0.03, "satelite.momentoMaxRueda");
    x.dato(mtq, "dipolo máximo (A·m²)", 0.2, "satelite.dipoloMax");
    x.dato(obc, "período del software (s)", 1, "mision.Ts");
    x.dato(mag, "ruido (T)", 3e-7, "adcs.sensores.magSigma");
    x.dato(sol, "ruido (°)", 0.1, "adcs.sensores.solSigmaGrados");
    x.dato(est, "ruido en x e y (segundos de arco)", 10, "adcs.sensores.estrellasSigmaSegundos.0");
    x.dato(est, "ruido en z (segundos de arco)", 60, "adcs.sensores.estrellasSigmaSegundos.2");
    x.dato(est, "giro máximo (°/s)", 1, "adcs.sensores.estrellasGiroMaxGrados");
  }

  private AbstractFunction p(String clave) { return copia.get(fun.get(clave)); }

  private PhysicalComponent actorPA(PhysicalComponentPkg k, String clave) {
    PhysicalComponent c = x.fisico(k, comp.get(clave).getName(), "", true, NODE);
    x.realiza(c, comp.get(clave));
    return c;
  }

  private PhysicalComponent equipo(PhysicalComponent sis, String nombre, String que) {
    return x.fisico(sis, nombre, "<p>" + que + "</p>", false, NODE);
  }

  private PhysicalComponent programa(PhysicalComponent sis, PhysicalComponent sobre, String nombre, String logico, String... funciones) {
    PhysicalComponent c = x.fisico(sis, nombre, "", false, BEHAVIOR);
    x.realiza(c, comp.get(logico));
    for (String g : funciones) x.asignar(c, p(g));
    x.desplegar(c, sobre);
    return c;
  }
}
