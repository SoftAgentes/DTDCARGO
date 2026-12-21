"use client";

import {Component, createRef, type ReactNode} from "react";

type Props = {canEdit: boolean; children: ReactNode};

// Captura el foco antes de que React retire el editor por su key.
export class AccessReadingBoundary extends Component<Props, {message: string}, boolean> {
  state = {message: ""};
  private root = createRef<HTMLDivElement>();

  getSnapshotBeforeUpdate(previous: Props) {
    return previous.canEdit && !this.props.canEdit &&
      !!this.root.current?.contains(document.activeElement);
  }

  componentDidUpdate(previous: Props, _state: {message: string}, hadFocus: boolean) {
    if (previous.canEdit && !this.props.canEdit) {
      if (hadFocus) this.root.current?.focus();
      this.setState({message: "El acceso de edici\u00f3n cambi\u00f3. Ahora est\u00e1s en modo lectura."});
    } else if (!previous.canEdit && this.props.canEdit) this.setState({message: ""});
  }

  render() {
    return <div ref={this.root} tabIndex={-1} role="group" aria-label="Contenido vigente en lectura">
      {this.props.children}
      <p aria-live="polite" aria-atomic="true">{this.state.message}</p>
    </div>;
  }
}
