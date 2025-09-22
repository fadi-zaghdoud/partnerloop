import React, { Component } from "react";

export default class ChatComposer extends Component {
  state = {
    newMessage: "",
  };

  handleSubmit = (event) => {
    event.preventDefault();
    const { newMessage } = this.state;
    if (newMessage.trim() !== "") {
      this.props.submitted(newMessage);
      this.setState({ newMessage: "" });
    }
  };

  handleCompose = (event) => {
    this.setState({ newMessage: event.target.value });
  };

  render() {
    const { newMessage } = this.state;

    const buttonStyle = {
      display: "inline-block",
      marginRight: "10px",
      padding: "8px 15px",
      backgroundColor: "#007bff",
      color: "#fff",
      border: "none",
      borderRadius: "4px",
      cursor: "pointer",
      fontWeight: "600",
      fontSize: "14px",
    };

    const iconButtonStyle = {
      ...buttonStyle,
      backgroundColor: "#6c757d",
      padding: "8px 10px",
      fontSize: "16px",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
    };

    return (
      <form onSubmit={this.handleSubmit}>
        <div className="border-0 type-massage">
          <div className="input-group">
            <input
              type="text"
              className="form-control text-area"
              placeholder="Type your message..."
              onChange={this.handleCompose}
              value={newMessage}
            />
          </div>

          <div
            className="input-group-append d-flex justify-content-between flex-wrap"
            style={{ marginTop: "10px" }}
          >
            <div>
              <button type="submit" style={buttonStyle}>
                <i className="far fa-paper-plane me-2"></i> SEND
              </button>
              <button type="button" style={iconButtonStyle}>
                <i className="fas fa-smile scale5 text-white"></i>
              </button>
              <button type="button" style={iconButtonStyle}>
                <i className="fas fa-paperclip scale5 text-white"></i>
              </button>
            </div>

            <div>
              <button type="button" style={iconButtonStyle}>
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M14.1203 5.03707C13.662 4.98187 12.5048 4.99997 12.0003 4.99997V2.99997C12.0001 2.82307 11.953 2.64939 11.8638 2.49661C11.7746 2.34384 11.6465 2.21744 11.4926 2.1303C11.3387 2.04315 11.1644 1.99838 10.9875 2.00053C10.8106 2.00269 10.6374 2.0517 10.4857 2.14257L2.48567 6.94257C2.3378 7.03156 2.21546 7.15728 2.13054 7.30751C2.04561 7.45775 2.00098 7.62739 2.00098 7.79997C2.00098 7.97255 2.04561 8.14219 2.13054 8.29243C2.21546 8.44266 2.3378 8.56838 2.48567 8.65737L10.4857 13.4574C10.6374 13.5482 10.8106 13.5972 10.9875 13.5994C11.1644 13.6016 11.3387 13.5568 11.4926 13.4696C11.6465 13.3825 11.7746 13.2561 11.8638 13.1033C11.953 12.9506 12.0001 12.7769 12.0003 12.6V11H14.0003C15.9303 11 18.9903 12.6973 18.9903 17.25C18.9908 17.4696 19.0635 17.6829 19.1972 17.857C19.3309 18.0312 19.5183 18.1566 19.7303 18.2137C19.9423 18.2709 20.1672 18.2568 20.3704 18.1735C20.5736 18.0902 20.7437 17.9424 20.8546 17.7529C21.5751 16.5077 21.9672 15.0998 21.9942 13.6614C22.0211 12.223 21.682 10.8014 21.0087 9.53007C20.3354 8.25873 19.35 7.17941 18.1451 6.39347C16.9401 5.60754 15.5551 5.14079 14.1203 5.03707Z"
                    fill="#717579"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </form>
    );
  }
}
