// src/store/rootReducers.js
import { combineReducers } from 'redux';
import todoReducers from './Reducers';
import chatReducer from './reducers/chatSlice'; // <-- import your chat reducer

const rootReducers = combineReducers({
  todoReducers,
  chat: chatReducer, // <-- register it under 'chat'
});

export default rootReducers;
