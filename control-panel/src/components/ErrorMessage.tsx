import { Component } from 'solid-js';
import { error } from '../store';

const ErrorMessage: Component = () => {
  const err = error();
  if (!err) return null;

  return <div class="error-message">{err}</div>;
};

export { ErrorMessage };
