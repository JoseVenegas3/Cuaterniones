package adcs.capella;

import java.util.*;
import org.eclipse.emf.ecore.EObject;
import org.eclipse.emf.ecore.util.EcoreUtil;
import org.polarsys.capella.common.data.modellingcore.*;
import org.polarsys.capella.core.data.capellacommon.*;
import org.polarsys.capella.core.data.capellacore.*;
import org.polarsys.capella.core.data.cs.*;
import org.polarsys.capella.core.data.ctx.*;
import org.polarsys.capella.core.data.fa.*;
import org.polarsys.capella.core.data.information.InformationFactory;
import org.polarsys.capella.core.data.information.Port;
import org.polarsys.capella.core.data.information.PortAllocation;
import org.polarsys.capella.core.data.information.PortRealization;
import org.polarsys.capella.core.data.information.datavalue.*;
import org.polarsys.capella.core.data.interaction.*;
import org.polarsys.capella.core.data.la.*;
import org.polarsys.capella.core.data.oa.*;
import org.polarsys.capella.core.data.pa.*;
import org.polarsys.capella.core.data.pa.deployment.*;
import org.polarsys.capella.core.model.helpers.*;

/** Piezas para armar un modelo de Capella con pocas líneas. Cada método crea el elemento y sus enlaces. */
final class Armar {
  /** Partes de cada componente: los intercambios y los diagramas se conectan a ellas. */
  final Map<Component, Part> partes = new LinkedHashMap<>();
  final Map<AbstractFunction, Component> asignadas = new LinkedHashMap<>();
  final List<FunctionalExchange> intercambios = new ArrayList<>();
  /** De cada función o componente, cuál realiza en la capa anterior. */
  final Map<EObject, EObject> arriba = new HashMap<>();

  AbstractFunction funcion(BlockArchitecture capa, String nombre, String que) {
    AbstractFunction raiz = BlockArchitectureExt.getRootFunction(capa), f;
    if (capa instanceof OperationalAnalysis) f = OaFactory.eINSTANCE.createOperationalActivity();
    else if (capa instanceof SystemAnalysis) f = CtxFactory.eINSTANCE.createSystemFunction();
    else if (capa instanceof LogicalArchitecture) f = LaFactory.eINSTANCE.createLogicalFunction();
    else f = PaFactory.eINSTANCE.createPhysicalFunction();
    f.setName(nombre);
    f.setDescription(que);
    raiz.getOwnedFunctions().add(f);
    return f;
  }

  /** Crea el componente y su parte dentro de `padre`, que puede ser un paquete u otro componente. */
  Component componente(EObject padre, String nombre, String que, boolean actor) {
    Component c;
    Part p = CsFactory.eINSTANCE.createPart(nombre);
    if (padre instanceof EntityPkg k) {
      Entity e = ComponentExt.createEntity(); c = e; k.getOwnedEntities().add(e); k.getOwnedParts().add(p);
    } else if (padre instanceof SystemComponentPkg k) {
      SystemComponent s = ComponentExt.createSystemComponent(); c = s; k.getOwnedSystemComponents().add(s); k.getOwnedParts().add(p);
    } else if (padre instanceof LogicalComponentPkg k) {
      LogicalComponent l = ComponentExt.createLogicalComponent(); c = l; k.getOwnedLogicalComponents().add(l); k.getOwnedParts().add(p);
    } else if (padre instanceof LogicalComponent k) {
      LogicalComponent l = ComponentExt.createLogicalComponent(); c = l; k.getOwnedLogicalComponents().add(l); k.getOwnedFeatures().add(p);
    } else if (padre instanceof PhysicalComponentPkg k) {
      PhysicalComponent l = ComponentExt.createPhysicalComponent(); c = l; k.getOwnedPhysicalComponents().add(l); k.getOwnedParts().add(p);
    } else {
      PhysicalComponent k = (PhysicalComponent) padre, l = ComponentExt.createPhysicalComponent();
      c = l; k.getOwnedPhysicalComponents().add(l); k.getOwnedFeatures().add(p);
    }
    c.setName(nombre);
    c.setDescription(que);
    c.setActor(actor);
    p.setAbstractType(c);
    partes.put(c, p);
    return c;
  }

  PhysicalComponent fisico(EObject padre, String nombre, String que, boolean actor, PhysicalComponentNature tipo) {
    PhysicalComponent c = (PhysicalComponent) componente(padre, nombre, que, actor);
    c.setNature(tipo);
    return c;
  }

  /** Pone un componente de comportamiento a funcionar sobre un equipo. */
  void desplegar(Component comportamiento, Component equipo) {
    PartDeploymentLink d = DeploymentFactory.eINSTANCE.createPartDeploymentLink();
    d.setDeployedElement(partes.get(comportamiento));
    d.setLocation(partes.get(equipo));
    partes.get(equipo).getOwnedDeploymentLinks().add(d);
  }

  void asignar(Component c, AbstractFunction... fs) {
    for (AbstractFunction f : fs) {
      ComponentFunctionalAllocation a = FaFactory.eINSTANCE.createComponentFunctionalAllocation();
      a.setSourceElement(c);
      a.setTargetElement(f);
      c.getOwnedFunctionalAllocation().add(a);
      asignadas.put(f, c);
    }
  }

  FunctionalExchange pasa(AbstractFunction de, AbstractFunction a, String que) {
    FunctionalExchange e = FunctionalExchangeExt.createFunctionalExchange(de, a);
    e.setName(que);
    if (!(e.getSource() instanceof FunctionPort sale)) { // en la capa operacional no hay puertos
      intercambios.add(e);
      return e;
    }
    // Un mismo dato sale por un solo puerto, aunque lo usen varias funciones
    for (FunctionalExchange o : intercambios)
      if (que.equals(o.getName()) && FunctionalExchangeExt.getSourceFunction(o) == de) {
        e.setSource(o.getSource());
        EcoreUtil.remove(sale);
        break;
      }
    ((FunctionPort) e.getSource()).setName(que);
    ((FunctionPort) e.getTarget()).setName(que);
    intercambios.add(e);
    return e;
  }

  /** Reúne los intercambios entre cada par de componentes de una capa en un solo intercambio de componentes. */
  Map<List<Component>, ComponentExchange> conectar(BlockArchitecture capa, Map<String, String> nombres) {
    Map<List<Component>, List<FunctionalExchange>> pares = new LinkedHashMap<>();
    for (FunctionalExchange e : intercambios) {
      if (BlockArchitectureExt.getRootBlockArchitecture(e) != capa) continue;
      Component a = asignadas.get(FunctionalExchangeExt.getSourceFunction(e)), b = asignadas.get(FunctionalExchangeExt.getTargetFunction(e));
      if (a != b) pares.computeIfAbsent(List.of(a, b), x -> new ArrayList<>()).add(e);
    }
    Map<List<Component>, ComponentExchange> salida = new LinkedHashMap<>();
    pares.forEach((par, es) -> {
      ComponentExchange c = ComponentExchangeExt.createComponentExchange(partes.get(par.get(0)), null, partes.get(par.get(1)), null,
          ComponentExchangeKind.FLOW, ComponentPortKind.FLOW, OrientationPortKind.OUT, ComponentPortKind.FLOW, OrientationPortKind.IN, false);
      String clave = par.get(0).getName() + " > " + par.get(1).getName();
      if (es.size() > 1 && !nombres.containsKey(clave)) throw new IllegalStateException("Falta nombre para " + clave);
      c.setName(nombres.getOrDefault(clave, es.get(0).getName()));
      for (ComponentExchange o : salida.values())
        if (c.getName().equals(o.getName()) && o.getSource().eContainer() == par.get(0)) {
          EObject sobra = c.getSource();
          c.setSource(o.getSource());
          EcoreUtil.remove(sobra);
          break;
        }
      ComponentPort sale = (ComponentPort) c.getSource(), entra = (ComponentPort) c.getTarget();
      sale.setName(c.getName());
      entra.setName(c.getName());
      for (FunctionalExchange e : es) {
        ComponentExchangeFunctionalExchangeAllocation x = FaFactory.eINSTANCE.createComponentExchangeFunctionalExchangeAllocation();
        x.setSourceElement(c);
        x.setTargetElement(e);
        c.getOwnedComponentExchangeFunctionalExchangeAllocations().add(x);
        puerto(sale, (Port) e.getSource());
        puerto(entra, (Port) e.getTarget());
      }
      salida.put(par, c);
    });
    return salida;
  }

  /** En la capa operacional los componentes se hablan por un medio de comunicación, sin puertos. */
  void medio(OperationalAnalysis capa, Component a, Component b, String nombre, FunctionalExchange lleva) {
    CommunicationMean c = OaFactory.eINSTANCE.createCommunicationMean(nombre);
    c.setKind(ComponentExchangeKind.FLOW);
    c.setSource((Entity) a);
    c.setTarget((Entity) b);
    capa.getOwnedEntityPkg().getOwnedComponentExchanges().add(c);
    ComponentExchangeFunctionalExchangeAllocation x = FaFactory.eINSTANCE.createComponentExchangeFunctionalExchangeAllocation();
    x.setSourceElement(c);
    x.setTargetElement(lleva);
    c.getOwnedComponentExchangeFunctionalExchangeAllocations().add(x);
  }

  private static void puerto(ComponentPort c, Port f) {
    if (c.getOwnedPortAllocations().stream().anyMatch(a -> a.getTargetElement() == f)) return;
    PortAllocation a = InformationFactory.eINSTANCE.createPortAllocation();
    a.setSourceElement(c);
    a.setTargetElement(f);
    c.getOwnedPortAllocations().add(a);
  }

  PhysicalLink enlace(Component a, Component b, String nombre, Component dueno, Collection<ComponentExchange> lleva) {
    PhysicalLink l = CsFactory.eINSTANCE.createPhysicalLink(nombre);
    for (Component c : List.of(a, b)) {
      PhysicalPort p = CsFactory.eINSTANCE.createPhysicalPort(nombre);
      c.getOwnedFeatures().add(p);
      l.getLinkEnds().add(p);
    }
    dueno.getOwnedPhysicalLinks().add(l);
    for (ComponentExchange e : lleva) {
      ComponentExchangeAllocation x = FaFactory.eINSTANCE.createComponentExchangeAllocation();
      x.setSourceElement(l);
      x.setTargetElement(e);
      l.getOwnedComponentExchangeAllocations().add(x);
    }
    return l;
  }

  FunctionalChain cadena(AbstractCapability dueno, String nombre, String que, FunctionalExchange... pasos) {
    FunctionalChain c = FunctionalChainExt.createFunctionalChain(dueno, new ArrayList<>(List.of(pasos)));
    c.setName(nombre);
    c.setDescription(que);
    return c;
  }

  /** Enlace de trazabilidad: `abajo` realiza a `arriba`, que está en la capa anterior. */
  void realiza(EObject abajo, EObject arriba) {
    AbstractTrace t;
    if (abajo instanceof AbstractFunction f) {
      FunctionRealization r = FaFactory.eINSTANCE.createFunctionRealization(); f.getOwnedFunctionRealizations().add(r); t = r;
    } else if (abajo instanceof FunctionalExchange e) {
      FunctionalExchangeRealization r = FaFactory.eINSTANCE.createFunctionalExchangeRealization(); e.getOwnedFunctionalExchangeRealizations().add(r); t = r;
    } else if (abajo instanceof ComponentExchange e) {
      ComponentExchangeRealization r = FaFactory.eINSTANCE.createComponentExchangeRealization(); e.getOwnedComponentExchangeRealizations().add(r); t = r;
    } else if (abajo instanceof FunctionalChain c) {
      FunctionalChainRealization r = FaFactory.eINSTANCE.createFunctionalChainRealization(); c.getOwnedFunctionalChainRealizations().add(r); t = r;
    } else if (abajo instanceof AbstractCapability c) {
      AbstractCapabilityRealization r = InteractionFactory.eINSTANCE.createAbstractCapabilityRealization(); c.getOwnedAbstractCapabilityRealizations().add(r); t = r;
    } else {
      ComponentRealization r = CsFactory.eINSTANCE.createComponentRealization(); ((Component) abajo).getOwnedComponentRealizations().add(r); t = r;
    }
    t.setSourceElement((TraceableElement) abajo);
    t.setTargetElement((TraceableElement) arriba);
    this.arriba.put(abajo, arriba);
    if (abajo instanceof FunctionalExchange a && arriba instanceof FunctionalExchange b) {
      puertoRealiza(a.getSource(), b.getSource());
      puertoRealiza(a.getTarget(), b.getTarget());
    } else if (abajo instanceof ComponentExchange a && arriba instanceof ComponentExchange b) {
      puertoRealiza(a.getSource(), b.getSource());
      puertoRealiza(a.getTarget(), b.getTarget());
    }
  }

  private static void puertoRealiza(EObject abajo, EObject arriba) {
    if (!(abajo instanceof Port a) || !(arriba instanceof Port b)) return;
    if (a.getOwnedPortRealizations().stream().anyMatch(r -> r.getTargetElement() == b)) return;
    PortRealization r = InformationFactory.eINSTANCE.createPortRealization();
    r.setSourceElement(a);
    r.setTargetElement(b);
    a.getOwnedPortRealizations().add(r);
  }

  /** Une cada intercambio de una capa con el que corresponde en la anterior. Si no existe, la capa de arriba está incompleta. */
  void trazar(BlockArchitecture capa) {
    for (FunctionalExchange e : List.copyOf(intercambios)) {
      if (BlockArchitectureExt.getRootBlockArchitecture(e) != capa) continue;
      EObject a = arriba.get(FunctionalExchangeExt.getSourceFunction(e)), b = arriba.get(FunctionalExchangeExt.getTargetFunction(e));
      if (a == null || b == null || a == b) continue;
      realiza(e, intercambios.stream().filter(o -> FunctionalExchangeExt.getSourceFunction(o) == a && FunctionalExchangeExt.getTargetFunction(o) == b).findFirst()
          .orElseThrow(() -> new IllegalStateException("Falta en la capa anterior: " + ((NamedElement) a).getName() + " > " + ((NamedElement) b).getName())));
    }
  }

  /** Un número con unidad, igual al de web/escenarios.json. `clave` dice de dónde sale. */
  void dato(CapellaElement de, String nombre, double valor, String clave) {
    FloatPropertyValue v = CapellacoreFactory.eINSTANCE.createFloatPropertyValue(nombre);
    v.setValue((float) valor);
    v.setDescription(clave);
    de.getOwnedPropertyValues().add(v);
    de.getAppliedPropertyValues().add(v);
  }

  void texto(CapellaElement de, String nombre, String valor) {
    StringPropertyValue v = CapellacoreFactory.eINSTANCE.createStringPropertyValue(nombre);
    v.setValue(valor);
    de.getOwnedPropertyValues().add(v);
    de.getAppliedPropertyValues().add(v);
  }

  /** Requisito escrito como restricción sobre las funciones que deben cumplirlo. */
  Constraint requisito(CapellaElement dueno, String id, String nombre, String enunciado, double limite, String escenario, List<? extends ModelElement> sobre) {
    Constraint c = CapellacoreFactory.eINSTANCE.createConstraint(id + ". " + nombre);
    OpaqueExpression x = DatavalueFactory.eINSTANCE.createOpaqueExpression();
    x.getBodies().add(enunciado);
    x.getLanguages().add("capella:linkedText");
    c.setOwnedSpecification(x);
    c.setDescription("<p>" + enunciado + "</p>");
    c.getConstrainedElements().addAll(sobre);
    dueno.getOwnedConstraints().add(c);
    dato(c, "límite", limite, "");
    texto(c, "escenario", escenario);
    return c;
  }

  Mode modo(Region r, String nombre, String que) {
    Mode m = CapellacommonFactory.eINSTANCE.createMode(nombre);
    m.setDescription(que);
    r.getOwnedStates().add(m);
    return m;
  }

  void transicion(Region r, AbstractState de, AbstractState a, String cuando) {
    StateTransition t = CapellacommonFactory.eINSTANCE.createStateTransition();
    t.setSource(de);
    t.setTarget(a);
    if (cuando != null) t.setTriggerDescription(cuando);
    r.getOwnedTransitions().add(t);
  }

  Scenario escenario(AbstractCapability dueno, String nombre, List<Component> columnas, FunctionalExchange... mensajes) {
    InteractionFactory F = InteractionFactory.eINSTANCE;
    Scenario s = F.createScenario(nombre);
    s.setKind(ScenarioKind.DATA_FLOW);
    dueno.getOwnedScenarios().add(s);
    Map<Component, InstanceRole> rol = new HashMap<>();
    for (Component c : columnas) {
      InstanceRole i = F.createInstanceRole(c.getName());
      i.setRepresentedInstance(partes.get(c));
      s.getOwnedInstanceRoles().add(i);
      rol.put(c, i);
    }
    for (FunctionalExchange e : mensajes) {
      EventSentOperation sale = F.createEventSentOperation();
      EventReceiptOperation llega = F.createEventReceiptOperation();
      sale.setOperation(e);
      llega.setOperation(e);
      s.getOwnedEvents().add(sale);
      s.getOwnedEvents().add(llega);
      MessageEnd a = F.createMessageEnd("envía"), b = F.createMessageEnd("recibe");
      a.setEvent(sale);
      b.setEvent(llega);
      a.getCoveredInstanceRoles().add(rol.get(asignadas.get(FunctionalExchangeExt.getSourceFunction(e))));
      b.getCoveredInstanceRoles().add(rol.get(asignadas.get(FunctionalExchangeExt.getTargetFunction(e))));
      s.getOwnedInteractionFragments().add(a);
      s.getOwnedInteractionFragments().add(b);
      SequenceMessage m = F.createSequenceMessage(e.getName());
      m.setKind(MessageKind.ASYNCHRONOUS_CALL);
      m.setSendingEnd(a);
      m.setReceivingEnd(b);
      s.getOwnedMessages().add(m);
    }
    return s;
  }
}
