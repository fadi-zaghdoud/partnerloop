import React, { Fragment, useContext, useState } from "react";
/// React router dom
import { Link } from "react-router-dom";
import { ThemeContext } from "../../../context/ThemeContext";
import LogoSvg from "../../../images/logos.png";


export function  NavMenuToggle(){
	setTimeout(()=>{	
		let mainwrapper = document.querySelector("#main-wrapper");
		if(mainwrapper.classList.contains('menu-toggle')){
			mainwrapper.classList.remove("menu-toggle");
		}else{
			mainwrapper.classList.add("menu-toggle");
		}
	},75);
}

const NavHader = () => {
  const [toggle, setToggle] = useState(false);
  const { navigationHader, openMenuToggle, background } = useContext(
    ThemeContext
  );
  return (
    <div className="nav-header">
      <Link to="/dashboard" className="brand-logo">
        {background.value === "dark" || navigationHader !== "color_1" ? (
			<Fragment>
				<img className="logo-abbr" src={LogoSvg} alt="PartnerLoop" width="75" height="80" style={{width: "75px", height: "80px", maxWidth: "none", maxHeight: "none"}} />
				<div className="brand-title">
					<h2 className="" style={{fontFamily: "Orbitron", fontWeight: "800"}}>S2T</h2>
					<span className="brand-sub-title" style={{fontFamily: "Cairo", fontWeight: "500"}}>تونس للأقطاب التكنولوجية الذكية</span>
				</div>
			</Fragment>
        ) : (
			<Fragment>
				<img className="logo-abbr" src={LogoSvg} alt="PartnerLoop" width="75" height="80" style={{width: "75px", height: "80px", maxWidth: "none", maxHeight: "none"}} />
				<div className="brand-title">
					<h2 className="" style={{fontFamily: "Orbitron", fontWeight: "800"}}>S2T</h2>
					<span className="brand-sub-title" style={{fontFamily: "Cairo", fontWeight: "500"}}>تونس للأقطاب التكنولوجية الذكية</span>
				</div>
			</Fragment>
        )}
      </Link>

      <div
        className="nav-control"
        onClick={() => {
          setToggle(!toggle);
          NavMenuToggle();
        }}
      >
        <div className={`hamburger ${toggle ? "is-active" : ""}`}>
          <span className="line"></span>
          <span className="line"></span>
          <span className="line"></span>
        </div>
      </div>
    </div>
  );
};

export default NavHader;
