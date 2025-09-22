import React, { Component } from "react";

import g1 from './../../../../images/group/g1.jpg';

export default class ChatWindow extends Component {
  componentDidUpdate(prevProps) {
    // Scroll to bottom when new messages arrive
    if (this.props.messagesList !== prevProps.messagesList) {
      this.messageListEnd?.scrollIntoView({ behavior: "smooth" });
    }
  }

  render() {
    const { messagesList } = this.props;

    return (
      <div className="chat-window">
        <div className="chat-box-area">
          <div className="dz-scroll" id="ChatWindowInner">
            {/* Only dynamic messages rendered here */}
            {Array.isArray(messagesList) && messagesList.length > 0 ? (
              messagesList.map((oneMessage, index) => (
                <div
                  className="media mb-4 justify-content-end align-items-end"
                  key={index}
                >
                  <div className="message-sent">
                    <p
                      className="mb-1 message"
                      style={{ color: "#1a73e8", fontWeight: "600" }}
                    >
                      {oneMessage.text}
                    </p>
                  </div>
                  <div className="image-box ms-sm-4 ms-2">
                    <img src={g1} alt="User avatar" className="rounded-circle img-1" />
                    <span className="active1"></span>
                  </div>
                </div>
              ))
            ) : (
              <p style={{ padding: "10px", color: "#888" }}>
                No messages yet. Start the conversation!
              </p>
            )}

            {/* Scroll target */}
            <div
              className="reference"
              ref={(node) => (this.messageListEnd = node)}
            />
          </div>
        </div>
      </div>
    );
  }
}
