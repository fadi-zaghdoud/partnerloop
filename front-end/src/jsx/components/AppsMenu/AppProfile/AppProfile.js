import React, { Fragment, useReducer, useState, useEffect, useRef } from "react";
import { connect } from "react-redux";
import { Button, Dropdown, Modal, Tab, Nav } from "react-bootstrap";
import { Link } from "react-router-dom";
import LightGallery from 'lightgallery/react';
// import styles
import 'lightgallery/css/lightgallery.css';
import 'lightgallery/css/lg-zoom.css';
import 'lightgallery/css/lg-thumbnail.css';
import lgThumbnail from 'lightgallery/plugins/thumbnail';
import lgZoom from 'lightgallery/plugins/zoom';
import { updateProfileAction, fetchCurrentUserAction } from '../../../../store/actions/AuthActions';
import Cropper from 'react-easy-crop';
import getCroppedImg from './utils/cropImage'; // We'll provide this utility
import { updatePassword } from '../../../../services/AuthService';

//** Import Image */
//** Import Image */
import profile01 from "../../../../images/profile/1.jpg";
import profile02 from "../../../../images/profile/2.jpg";
import profile03 from "../../../../images/profile/3.jpg";
import profile04 from "../../../../images/profile/4.jpg";
import profile05 from "../../../../images/profile/5.jpg";
import profile06 from "../../../../images/profile/6.jpg";
import profile07 from "../../../../images/profile/7.jpg";
import profile08 from "../../../../images/profile/8.jpg";
import profile09 from "../../../../images/profile/9.jpg";
import defaultProfile from "../../../../images/profile/profile.png";
import PageTitle from "../../../layouts/PageTitle";

const galleryBlog = [
	{image: profile03}, {image: profile04},
	{image: profile02}, {image: profile04},
	{image: profile03}, {image: profile02},
];
const initialState = false;
const reducer = (state, action) =>{
	switch (action.type){
		case 'sendMessage':
			return { ...state, sendMessage: !state.sendMessage }		
		case 'postModal':
			return { ...state, post: !state.post }
		case 'linkModal':
			return { ...state, link: !state.link }		
		case 'cameraModal':
			return { ...state, camera: !state.camera }		
		case 'replyModal':
			return { ...state, reply: !state.reply }
		default:
			return state	
	}	
}

const AppProfile = ({ user, updateProfile, fetchCurrentUser }) => {
	const onInit = () => {
		//console.log('lightGallery has been initialized');
	};
  	const options = {
     	settings: {
			overlayColor: "#000000",
     	},
 	};
	const [state, dispatch] = useReducer(reducer, initialState);
	
	// Form state for settings
	const [formData, setFormData] = useState({
		aboutMe: user?.aboutMe || '',
		email: user?.email || '',
		firstName: user?.firstName || '',
		lastName: user?.lastName || '',
		phone: user?.phone || '',
		skills: user?.skills || [],
		languages: user?.languages || []
	});

	const [skillInput, setSkillInput] = useState('');
	const [languageInput, setLanguageInput] = useState('');

	const [showPhotoMenu, setShowPhotoMenu] = useState(false);
	const [showViewPhoto, setShowViewPhoto] = useState(false);
	const fileInputRef = useRef();

	const [selectedImage, setSelectedImage] = useState(null);
	const [previewAvatar, setPreviewAvatar] = useState(null);

	const [showCropModal, setShowCropModal] = useState(false);
	const [crop, setCrop] = useState({ x: 0, y: 0 });
	const [zoom, setZoom] = useState(1);
	const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

	// Add state for password fields
	const [currentPassword, setCurrentPassword] = useState('');
	const [newPassword, setNewPassword] = useState('');

	const addSkill = () => {
		if (skillInput.trim() && !formData.skills.includes(skillInput.trim())) {
			setFormData(prev => ({
				...prev,
				skills: [...prev.skills, skillInput.trim()]
			}));
			setSkillInput('');
		}
	};

	const removeSkill = (skillToRemove) => {
		setFormData(prev => ({
			...prev,
			skills: prev.skills.filter(skill => skill !== skillToRemove)
		}));
	};

	const addLanguage = () => {
		if (languageInput.trim() && !formData.languages.includes(languageInput.trim())) {
			setFormData(prev => ({
				...prev,
				languages: [...prev.languages, languageInput.trim()]
			}));
			setLanguageInput('');
		}
	};

	const removeLanguage = (languageToRemove) => {
		setFormData(prev => ({
			...prev,
			languages: prev.languages.filter(language => language !== languageToRemove)
		}));
	};

	const handleInputChange = (e) => {
		const { name, value } = e.target;
		setFormData(prev => ({
			...prev,
			[name]: value
		}));
	};

	const handlePhotoChange = (e) => {
		const file = e.target.files[0];
		if (!file) return;
	  
		if (!file.type.startsWith('image/')) {
		  alert('Please select a valid image file.');
		  return;
		}
	  
		const objectUrl = URL.createObjectURL(file);
		setSelectedImage(objectUrl);
		setShowCropModal(true);
	  
		// Reset the input so same file can be picked again later
		e.target.value = null;
	  };
	  
	  

	useEffect(() => {
		fetchCurrentUser();
	}, [fetchCurrentUser]);

	useEffect(() => {
		if (user) {
			setFormData({
				aboutMe: user?.aboutMe || '',
				email: user?.email || '',
				firstName: user?.firstName || '',
				lastName: user?.lastName || '',
				phone: user?.phone || '',
				skills: user?.skills || [],
				languages: user?.languages || []
			});
		}
	}, [user]);

	const handleSubmit = async (e) => {
		e.preventDefault();
		try {
			if (currentPassword && newPassword) {
				// Try to update password
				await updatePassword(currentPassword, newPassword, newPassword);
				alert('Password updated successfully!');
				setCurrentPassword('');
				setNewPassword('');
			} else {
				// Update profile info
				await updateProfile(formData);
				fetchCurrentUser();
				alert('Profile updated successfully!');
			}
		} catch (err) {
			alert(err.message || 'Failed to update profile or password.');
		}
	};

	return (
		<Fragment>
		  {/* Crop Modal */}
		  <Modal show={showCropModal} onHide={() => setShowCropModal(false)} centered size="lg">
			<Modal.Header closeButton>
			  <Modal.Title>Crop & Customize Photo</Modal.Title>
			</Modal.Header>
			<Modal.Body style={{ minHeight: 400 }}>
			  {selectedImage && (
				<div style={{ position: 'relative', width: '100%', height: 350, background: '#333' }}>
				  <Cropper
					image={selectedImage}
					crop={crop}
					zoom={zoom}
					aspect={1}
					cropShape="round"
					onCropChange={setCrop}
					onZoomChange={setZoom}
					onCropComplete={(_, croppedAreaPixels) => setCroppedAreaPixels(croppedAreaPixels)}
				  />
				</div>
			  )}
			</Modal.Body>
			<Modal.Footer>
			  <Button variant="secondary" onClick={() => setShowCropModal(false)}>
				Cancel
			  </Button>
			  <Button variant="primary" onClick={async () => {
  if (selectedImage && croppedAreaPixels) {
    try {
      // 1️⃣ Crop the image on the client
      const croppedBlob = await getCroppedImg(selectedImage, croppedAreaPixels);

      // 2️⃣ Upload to Cloudinary
      const formData = new FormData();
      formData.append('file', croppedBlob, 'profile.jpg');
      formData.append('upload_preset', 'PartnerLoop'); // Your Cloudinary unsigned preset

      const res = await fetch('https://api.cloudinary.com/v1_1/dkkfaszir/image/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      console.log('Cloudinary response', data);

      if (data.secure_url) {
        // 3️⃣ Update UI with new avatar
        setSelectedImage(data.secure_url);
        setShowCropModal(false);
        setPreviewAvatar(data.secure_url);

        // 4️⃣ Optionally save to your database
        await updateProfile({ avatar: data.secure_url });
        fetchCurrentUser();
      } else {
        alert('Failed to upload image to Cloudinary. Check your upload_preset and account.');
      }

    } catch (err) {
      console.error(err);
      alert('Error uploading image.');
    }
  }
}}>
  Save
</Button>

			</Modal.Footer>
		  </Modal>
		  <PageTitle activeMenu="Profile" motherMenu="App" />
	
		  <div className="row">
			<div className="col-lg-12">
			  <div className="profile card card-body px-3 pt-3 pb-0">
				<div className="profile-head">
				  <div className="photo-content ">
					<div className="cover-photo rounded"></div>
				  </div>
				  <div className="profile-info">
					<div className="profile-photo position-relative" style={{ cursor: "pointer" }}>
					  <img
						src={user?.avatar || defaultProfile}
						className="img-fluid rounded-circle"
						alt="profile"
						onClick={() => setShowPhotoMenu((prev) => !prev)}
					  />
					  {showPhotoMenu && (
						<div
						  className="photo-menu-dropdown"
						  style={{
							position: "absolute",
							top: "100%",
							left: "50%",
							transform: "translateX(-50%)",
							background: "#fff",
							border: "1px solid #ddd",
							borderRadius: 4,
							zIndex: 10,
							minWidth: 120,
							boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
						  }}
						>
						  <button
							className="dropdown-item"
							onClick={() => {
							  setShowViewPhoto(true);
							  setShowPhotoMenu(false);
							}}
						  >
							View Photo
						  </button>
						  <button
							className="dropdown-item"
							onClick={() => {
							  if (fileInputRef.current) fileInputRef.current.click();
							  setShowPhotoMenu(false);
							}}
						  >
							Change Photo
						  </button>
						  <button
							  className="dropdown-item"
							  style={{ color: 'red' }}
							  onClick={async () => {
							    try {
							      await updateProfile({ avatar: "https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png" });
							      fetchCurrentUser();
							      setShowPhotoMenu(false);
							    } catch (err) {
							      alert('Error resetting avatar.');
							    }
							  }}
							>
							  Delete Photo
							</button>

						</div>
					  )}
					  <input
						type="file"
						ref={fileInputRef}
						style={{ display: "none" }}
						accept="image/*"
						onChange={handlePhotoChange}
					  />
					</div>
					<div className="profile-details">
					  <div className="profile-name px-3 pt-2">
						<h4 className="text-primary mb-0">{(formData.firstName || formData.lastName) ? `${formData.firstName} ${formData.lastName}` : user?.firstName ? `${user.firstName} ${user.lastName}` : 'User Name'}</h4>
						<p>{user?.userType || 'User'}</p>
					  </div>
					  <div className="profile-email px-2 pt-2">
						<h4 className="text-muted mb-0">{user?.email || 'user@example.com'}</h4>
						<p>Email</p>
					  </div>
					  <Dropdown className="dropdown ms-auto">
						<Dropdown.Toggle
						  variant="primary"
						  className="btn btn-primary light sharp i-false"
						  data-toggle="dropdown"
						  aria-expanded="true"
						>
						  <svg
							xmlns="http://www.w3.org/2000/svg"
							//    xmlns:xlink="http://www.w3.org/1999/xlink"
							width="18px"
							height="18px"
							viewBox="0 0 24 24"
							version="1.1"
						  >
							<g
							  stroke="none"
							  strokeWidth="1"
							  fill="none"
							  fillRule="evenodd"
							>
							  <rect x="0" y="0" width="24" height="24"></rect>
							  <circle fill="#000000" cx="5" cy="12" r="2"></circle>
							  <circle fill="#000000" cx="12" cy="12" r="2"></circle>
							  <circle fill="#000000" cx="19" cy="12" r="2"></circle>
							</g>
						  </svg>
						</Dropdown.Toggle>
						<Dropdown.Menu className="dropdown-menu dropdown-menu-right">
						  <Dropdown.Item className="dropdown-item">
							<i className="fa fa-user-circle text-primary me-2" />
							View profile
						  </Dropdown.Item>
						  <Dropdown.Item className="dropdown-item">
							<i className="fa fa-users text-primary me-2" />
							Add to close friends
						  </Dropdown.Item>
						  <Dropdown.Item className="dropdown-item">
							<i className="fa fa-plus text-primary me-2" />
							Add to group
						  </Dropdown.Item>
						  <Dropdown.Item className="dropdown-item">
							<i className="fa fa-ban text-primary me-2" />
							Block
						  </Dropdown.Item>
						</Dropdown.Menu>
					  </Dropdown>
					</div>
				  </div>
				</div>
			  </div>
			</div>
		  </div>
		  <div className="row">
			<div className="col-xl-4">
				<div className="row">
					<div className="col-lg-12">
						<div className="card">
							<div className="card-body">
								<div className="profile-statistics">
									<div className="text-center">
										<div className="row">
											<div className="col">
												<h3 className="m-b-0">{user?.followers || 0}</h3><span>Follower</span>
											</div>
											<div className="col">
												<h3 className="m-b-0">{user?.posts || 0}</h3> <span>Posts</span>
											</div>
											<div className="col">
												<h3 className="m-b-0">{user?.reviews || 0}</h3> <span>Reviews</span>
											</div>
										</div>
										<div className="mt-4">
											<Link	to="/post-details"	className="btn btn-primary mb-1 me-1">Follow</Link>
										<Button as="a" href="#" className="btn btn-primary mb-1 ms-1" onClick={() => dispatch({type:'sendMessage'})}>Send Message</Button>
										</div>
									</div>
								  
								</div>
							</div>
						</div>
					</div>	
					{user?.posts > 0 && (
					<div className="col-lg-12">
						<div className="card">
							<div className="card-header border-0 pb-0">
								<h5 className="text-primary">Today Highlights</h5>
							</div>	
							<div className="card-body pt-3"	>	
								<div className="profile-blog ">
									<img  src={profile01}  alt="profile" className="img-fluid  mb-4 w-100 " />
									<Link to="/post-details"> <h4>Darwin Creative Agency Theme</h4> </Link>
									<p className="mb-0">
										A small river named Duden flows by their place and supplies
										it with the necessary regelialia. It is a paradisematic
										country, in which roasted parts of sentences fly into your
										mouth.
									</p>
								</div>
							</div>	
						</div>
					</div>
					)}
					<div className="col-lg-12">
						<div className="card">
							<div className="card-header border-0 pb-0">
								<h5 className="text-primary ">Interest</h5>
							</div>
							<div className="card-body pt-3">
								<div className="profile-interest ">
	
								<LightGallery
									onInit={onInit}
									speed={500}
									plugins={[lgThumbnail, lgZoom]}
									elementClassNames="row sp4"
								>
									
									{galleryBlog.map((item,index)=>(
									<div data-src={item.image} className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1" key={index}>
										<img src={item.image} style={{width:"100%"}} alt="gallery"/>
									</div>
									))}
								</LightGallery>	
									 {/* <SRLWrapper options={options}> 
										<div className="row sp4">
											<div className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1">
												<a href={profile02}> <img src={profile02} alt="profileImage" className="img-fluid" /> </a>
											</div>
											<div className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1">
												<a href={profile03}> <img src={profile03} alt="profile" className="img-fluid"/></a>
											</div>
											<div className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1">
												<a href={profile04}><img src={profile04} alt="profile" className="img-fluid" /> </a>
											</div>
											<div className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1">
												{" "}
												<a href={profile02}><img src={profile02} alt="profile" className="img-fluid" /> </a>
											</div>
											<div className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1">
												<a href={profile03} className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col" >
													<img src={profile03} alt="profile"	className="img-fluid"/>	
												</a>
											</div>
											<div className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col mb-1">
												<a href={profile04}	className="col-lg-4 col-xl-4 col-sm-4 col-6 int-col">
													<img  src={profile04} alt="profile"	className="img-fluid"/>
												</a>
											</div>
										</div>
									 </SRLWrapper> */}
								</div>
							</div>	
						</div>
					</div>	
					{user?.posts > 0 && (
					<div className="col-lg-12">
						<div className="card">
							<div className="card-header border-0 pb-0">
								<h5 className="text-primary">Our Latest News</h5>
							</div>	
							<div className="card-body pt-3">
								<div className="profile-news">
								  <div className="media pt-3 pb-3">
									<img src={profile05} alt="" className="me-3 rounded" width={75}/>
									<div className="media-body">
										<h5 className="m-b-5">
											<Link to="/post-details" className="text-black">
												Collection of textile samples
											</Link>
										</h5>
										<p className="mb-0">I shared this on my fb wall a few months back, and I thought. </p>
									</div>
								  </div>
								  <div className="media pt-3 pb-3">
									<img src={profile06} alt=""  className="me-3 rounded" width={75}/>
									<div className="media-body">
										<h5 className="m-b-5">
											<Link to="/post-details" className="text-black">
											Collection of textile samples
											</Link>
										</h5>
										<p className="mb-0">
											I shared this on my fb wall a few months back, and I
											thought.
										</p>
									</div>
								  </div>
								  <div className="media pt-3 ">
									<img src={profile07} alt="" className="me-3 rounded" width={75} />
									<div className="media-body">
										<h5 className="m-b-5">
											<Link to="/post-details" className="text-black">
												Collection of textile samples
											</Link>
										</h5>
										<p className="mb-0">
											I shared this on my fb wall a few months back, and I thought.
										</p>
									</div>
								  </div>
								</div>
							</div>	
						</div>
					</div>
					)}	
				</div>	
			</div>	
			<div className="col-xl-8">
			  <div className="card">
				<div className="card-body">
				  <div className="profile-tab">
					<div className="custom-tab-1">
						<Tab.Container defaultActiveKey='Posts'>					
							<Nav as='ul' className="nav nav-tabs">
								<Nav.Item as='li' className="nav-item">
									<Nav.Link to="#my-posts" eventKey='Posts'>Posts</Nav.Link>
								</Nav.Item>
								<Nav.Item as='li'i className="nav-item">
									<Nav.Link to="#about-me"  eventKey='About'>Contact</Nav.Link>
								</Nav.Item>
								<Nav.Item as='li' className="nav-item">
									<Nav.Link to="#profile-settings" eventKey='Setting'>Setting</Nav.Link>
								</Nav.Item>
							</Nav>
							<Tab.Content>
								<Tab.Pane id="my-posts"  eventKey='Posts'>
									<div className="my-post-content pt-3">
										{user?.posts === 0 ? (
											<div className="text-center py-5">
												<h4 className="text-muted">No posts yet</h4>
												<p className="text-muted">Start sharing your thoughts and experiences!</p>
											</div>
										) : (
											<>
												<div className="post-input">
													<textarea name="textarea" id="textarea" cols={30} rows={5} className="form-control bg-transparent" placeholder="Please type what you want...."defaultValue={""}/>
													<Link to="/app-profile" className="btn btn-primary light px-3 me-2"  onClick={() => dispatch({type:'linkModal'})}>
														<i className="fa fa-link m-0" />{" "}
													</Link>
													{/* Modal */}
													
													<Link to={"#"} className="btn btn-primary light px-3 me-1"  data-target="#cameraModal" onClick={() => dispatch({type:'cameraModal'})}>
														<i className="fa fa-camera m-0" />{" "}
													</Link>
													{/* Modal */}
											
											<Link to={"#"} className="btn btn-primary ms-1" data-target="#postModal" onClick={() => dispatch({type:'postModal'})}>Post</Link>
													{/* Modal */}
												</div>
	
												<div className="profile-uoloaded-post border-bottom-1 pb-5">
													<img src={profile08} alt="" className="img-fluid w-100 rounded" />
													<Link className="post-title" to="/post-details">
														<h3 className="text-black">Collection of textile samples lay spread</h3>
													</Link>
													<p>
														A wonderful serenity has take possession of my entire soul like these sweet morning of spare which enjoy whole heart.A wonderful serenity has take 
														possession of my entire soul like these sweet morning of spare which enjoy whole heart.
													</p>
													<button className="btn btn-primary me-2">
														<span className="me-2"> <i className="fa fa-heart" /> </span>Like 
													</button>
													<button className="btn btn-secondary" onClick={() => dispatch({type:'replyModal'})}>
														<span className="me-2"> <i className="fa fa-reply" /></span>Reply
													</button>
												</div>
												<div className="profile-uoloaded-post border-bottom-1 pb-5">
													<img src={profile09} alt="" className="img-fluid w-100 rounded" />
													<Link className="post-title" to="/post-details">
														<h3 className="text-black">Collection of textile samples lay spread</h3>
													</Link>
													<p>
														A wonderful serenity has take possession of my
														entire soul like these sweet morning of spare which
														enjoy whole heart.A wonderful serenity has take
														possession of my entire soul like these sweet
														morning of spare which enjoy whole heart.
													</p>
													<button className="btn btn-primary me-2">
														<span className="me-2"> <i className="fa fa-heart" /> </span>Like
													</button>
													<button className="btn btn-secondary" onClick={() => dispatch({type:'replyModal'})}>
														<span className="me-2">  <i className="fa fa-reply" /></span>Reply
													</button>
												</div>
												<div className="profile-uoloaded-post pb-3">
													<img src={profile08} alt="" className="img-fluid  w-100 rounded" />
													<Link className="post-title" to="/post-details">
														<h3 className="text-black">Collection of textile samples lay spread</h3>
													</Link>
													<p>
														A wonderful serenity has take possession of my
														entire soul like these sweet morning of spare which
														enjoy whole heart.A wonderful serenity has take
														possession of my entire soul like these sweet
														morning of spare which enjoy whole heart.
													</p>
													<button className="btn btn-primary me-2">
														<span className="me-2"><i className="fa fa-heart" /></span>Like
													</button>
													<button className="btn btn-secondary" onClick={() => dispatch({type:'replyModal'})}>
														<span className="me-2"> <i className="fa fa-reply" /></span>Reply
													</button>
												</div>
											</>
										)}
									</div>
								</Tab.Pane>
								<Tab.Pane id="about-me" eventKey='About'>
									<div className="profile-about-me">
										<div className="pt-4 border-bottom-1 pb-3">
											<h4 className="text-primary">About Me</h4>
											<p className="mb-2">
												{formData.aboutMe || user?.aboutMe || "No about me added yet. Go to Settings to add your about me."}
											</p>
										</div>
									</div>
									<div className="profile-skills mb-5">
										<h4 className="text-primary mb-2">Skills</h4>
										{formData.skills && formData.skills.length > 0 ? (
											formData.skills.map((skill, idx) => (
												<span key={idx} className="btn btn-primary light btn-xs mb-1 me-1">{skill}</span>
											))
										) : user?.skills && user.skills.length > 0 ? (
											user.skills.map((skill, idx) => (
												<span key={idx} className="btn btn-primary light btn-xs mb-1 me-1">{skill}</span>
											))
										) : (
											<span className="text-muted">No skills added yet.</span>
										)}
									</div>
									<div className="profile-lang mb-5">
										<h4 className="text-primary mb-2">Language</h4>
										{formData.languages && formData.languages.length > 0 ? (
											formData.languages.map((lang, idx) => (
												<span key={idx} className="btn btn-primary light btn-xs mb-1 me-1">{lang}</span>
											))
										) : user?.languages && user.languages.length > 0 ? (
											user.languages.map((lang, idx) => (
												<span key={idx} className="btn btn-primary light btn-xs mb-1 me-1">{lang}</span>
											))
										) : (
											<span className="text-muted">No languages added yet.</span>
										)}
									</div>
									<div className="profile-personal-info">
										<h4 className="text-primary mb-4">
											Personal Information
										</h4>
										<div className="row mb-2">
											<div className="col-3">
												<h5 className="f-w-500"> Name<span className="pull-right">:</span></h5>
											</div>
											<div className="col-9">
												<span>{(formData.firstName || formData.lastName) ? `${formData.firstName} ${formData.lastName}` : user?.firstName ? `${user.firstName} ${user.lastName}` : 'Not set'}</span>
											</div>
										</div>
										<div className="row mb-2">
											<div className="col-3">
												<h5 className="f-w-500">Email<span className="pull-right">:</span></h5>
											</div>
											<div className="col-9">
												<span>{user?.email || 'Not set'}</span>
											</div>
										</div>
										<div className="row mb-2">
											<div className="col-3">
												<h5 className="f-w-500">Phone<span className="pull-right">:</span></h5>
											</div>
											<div className="col-9">
												<span>{formData.phone || user?.phone || 'Not set'}</span>
											</div>
										</div>
										<div className="row mb-2">
											<div className="col-3">
												<h5 className="f-w-500">User Type<span className="pull-right">:</span></h5>
											</div>
											<div className="col-9">
												<span>{user?.userType || 'Not set'}</span>
											</div>
										</div>
									</div>
								</Tab.Pane>
								<Tab.Pane id="profile-settings" eventKey='Setting'>
									<div className="pt-3">
										<div className="settings-form">
											<h4 className="text-primary">Profile Settings</h4>
											<form onSubmit={handleSubmit}>
												<div className="form-group mb-3">
													<label className="form-label">About Me</label>
													<textarea 
														name="aboutMe"
														value={formData.aboutMe}
														onChange={handleInputChange}
														className="form-control" 
														rows={4} 
														placeholder="Tell us about yourself..."
														maxLength={200}
													/>
													<small className="text-muted">
														{formData.aboutMe.length}/200 characters
													</small>
												</div>
												<div className="row">
													<div className="form-group mb-3 col-md-6">
														<label className="form-label">First Name</label>
														<input 
															type="text" 
															name="firstName"
															value={formData.firstName}
															onChange={handleInputChange}
															placeholder="First Name" 
															className="form-control"
														/>
													</div>
													<div className="form-group mb-3 col-md-6">
														<label className="form-label">Last Name</label>
														<input 
															type="text" 
															name="lastName"
															value={formData.lastName}
															onChange={handleInputChange}
															placeholder="Last Name" 
															className="form-control"
														/>
													</div>
												</div>
												<div className="row">
													<div className="form-group mb-3 col-md-6">
														<label className="form-label">Email</label>
														<input 
															type="email" 
															name="email"
															value={formData.email}
															onChange={handleInputChange}
															placeholder="Email" 
															className="form-control"
														/>
													</div>
													<div className="form-group mb-3 col-md-6">
														<label className="form-label">Phone</label>
														<input 
															type="tel" 
															name="phone"
															value={formData.phone}
															onChange={handleInputChange}
															placeholder="Phone Number" 
															className="form-control"
														/>
													</div>
												</div>
												<div className="form-group mb-3">
													<label className="form-label">Skills</label>
													<div className="d-flex mb-2">
														<input 
															type="text" 
															value={skillInput}
															onChange={(e) => setSkillInput(e.target.value)}
															placeholder="Enter a skill" 
															className="form-control me-2"
															onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addSkill())}
														/>
														<button 
															type="button" 
															className="btn btn-primary" 
															onClick={addSkill}
														>
															Add
														</button>
													</div>
													<div className="d-flex flex-wrap">
														{formData.skills.map((skill, index) => (
															<span key={index} className="btn btn-primary light btn-xs mb-1 me-1">
																{skill}
																<button 
																	type="button" 
																	className="btn-close btn-close-white ms-1" 
																	onClick={() => removeSkill(skill)}
																	style={{fontSize: '0.5rem'}}
																></button>
															</span>
														))}
													</div>
												</div>
												<div className="form-group mb-3">
													<label className="form-label">Languages</label>
													<div className="d-flex mb-2">
														<input 
															type="text" 
															value={languageInput}
															onChange={(e) => setLanguageInput(e.target.value)}
															placeholder="Enter a language" 
															className="form-control me-2"
															onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addLanguage())}
														/>
														<button 
															type="button" 
															className="btn btn-primary" 
															onClick={addLanguage}
														>
															Add
														</button>
													</div>
													<div className="d-flex flex-wrap">
														{formData.languages.map((language, index) => (
															<span key={index} className="btn btn-primary light btn-xs mb-1 me-1">
																{language}
																<button 
																	type="button" 
																	className="btn-close btn-close-white ms-1" 
																	onClick={() => removeLanguage(language)}
																	style={{fontSize: '0.5rem'}}
																></button>
															</span>
														))}
													</div>
												</div>
												<div className="row">
													{(!user?.oauthProvider || user?.oauthProvider === null) && (
														<>
															<div className="form-group mb-3 col-md-6">
																<label className="form-label">Current Password</label>
																<input
																	type="password"
																	name="currentPassword"
																	value={currentPassword}
																	onChange={e => setCurrentPassword(e.target.value)}
																	placeholder="Enter your current password"
																	className="form-control"
																/>
															</div>
															<div className="form-group mb-3 col-md-6">
																<label className="form-label">New Password</label>
																<input
																	type="password"
																	name="newPassword"
																	value={newPassword}
																	onChange={e => setNewPassword(e.target.value)}
																	placeholder="Enter your new password"
																	className="form-control"
																/>
															</div>
														</>
													)}
												</div>
												<button className="btn btn-primary" type="submit">Update Profile</button>
											</form>
										</div>
									</div>
								</Tab.Pane>
							</Tab.Content>	
						</Tab.Container>		
					</div>
				  </div>
				</div>
			  </div>
			</div>
		  </div>
		  {/* send Modal */}
			  <Modal className="modal fade" show={state.sendMessage} onHide={()=>dispatch({type:'sendMessage'})}>
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Send Message</h5>
						<Button variant="" type="button" className="btn-close" data-dismiss="modal" onClick={() => dispatch({type:'sendMessage'})}>
							
						</Button>
					</div>
					<div className="modal-body">
						<form className="comment-form" onSubmit={(e) => { e.preventDefault(); dispatch({type:'sendMessage'}); }}>
							<div className="row">
								<div className="col-lg-6">
									<div className="form-group mb-3">
										<label htmlFor="author" className="text-black font-w600">  Name <span className="required">*</span> </label>
										<input type="text" className="form-control" defaultValue="Author" name="Author" placeholder="Author" />
									</div>
								</div>
								<div className="col-lg-6">
									<div className="form-group mb-3">
										<label htmlFor="email" className="text-black font-w600"> Email <span className="required">*</span></label>
										<input type="text" className="form-control" defaultValue="Email" placeholder="Email" name="Email"/>
									</div>
								</div>
								<div className="col-lg-12">
									<div className="form-group mb-3">
										<label htmlFor="comment" className="text-black font-w600">Comment</label>
										<textarea rows={4} className="form-control" name="comment" placeholder="Comment" defaultValue={""}/>
									</div>
								</div>
								<div className="col-lg-12">
									<div className="form-group mb-3">
										<input type="submit" value="Post Comment" className="submit btn btn-primary" name="submit"/>
									</div>
								</div>
							</div>
						</form>
					</div>
				</div>
			</Modal>
		  {/* Post Modal */}
			  <Modal show={state.post} className="modal fade" id="postModal" onHide={() => dispatch({type:'postModal'})}>
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Post</h5>
						<Button variant=""  type="button" className="close" data-dismiss="modal" onClick={() => dispatch({type:'postModal'})} >
							<span>×</span>
						</Button>
						
					</div>
					<div className="modal-body">
						<textarea name="textarea" id="textarea" cols={30} rows={5} className="form-control mb-2 bg-transparent" placeholder="Please type what you want...." defaultValue={""}/>
						<Link className="btn btn-primary btn-rounded mt-1" to="/app-profile">Post</Link>
					</div>
				</div>
			</Modal>
			 {/* Link Modal */}
			  <Modal show={state.link}  className="modal fade post-input" id="linkModal" onHide={() => dispatch({type:'linkModal'})}>
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Social Links</h5>
						<button type="button" className="btn-close" data-dismiss="modal" onClick={() => dispatch({type:'linkModal'})}>
						</button>
					</div>
					<div className="modal-body">
						<Link className="btn-social me-1 facebook" to="/app-profile"><i className="fab fa-facebook-f" /></Link>
						<Link className="btn-social me-1 google-plus" to="/app-profile"> <i className="fab fa-google-plus" /></Link>
						<Link className="btn-social me-1 linkedin" to="/app-profile"><i className="fab fa-linkedin" /></Link>
						<Link className="btn-social me-1 instagram" to="/app-profile"> <i className="fab fa-instagram" /></Link>
						<Link className="btn-social me-1 twitter" to="/app-profile"><i className="fab fa-twitter" /></Link>
						<Link className="btn-social me-1 youtube" to="/app-profile"><i className="fab fa-youtube" /></Link>
						<Link className="btn-social whatsapp" to="/app-profile"><i className="fab fa-whatsapp" /></Link>
					</div>
				</div>
			</Modal>
			 {/* Camera Modal */}
			  <Modal show={state.camera}  className="modal fade" id="cameraModal" onHide={() => dispatch({type:'cameraModal'})}>
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Upload images</h5>
						<button type="button" className="btn-close" data-dismiss="modal" onClick={() => dispatch({type:'cameraModal'})}>
						</button>
					</div>
					<div className="modal-body">
						<div className="input-group mb-3">
								<span className="input-group-text">Upload</span>
							<div className="form-file">
								<input type="file" className="form-file-input"/>
							</div>
						</div>
					</div>
				</div>
			</Modal>
			 {/* Reply Modal */}
			  <Modal   show={state.reply}  className="modal fade" id="replyModal" onHide={()=>dispatch({type:'replyModal'})}>
				<div className="modal-content">
					<div className="modal-header">
						<h5 className="modal-title">Post Reply</h5>
						<button type="button" className="btn-close"  onClick={() => dispatch({type:'replyModal'})}></button>
					</div>
					<div className="modal-body">
						<form>
							<textarea className="form-control" rows="4">Message</textarea>
						</form>
					</div>
					<div className="modal-footer">
						<button type="button" className="btn btn-danger light"  onClick={() => dispatch({type:'replyModal'})}>Close</button>
						<button type="button" className="btn btn-primary">Reply</button>
					</div>
				</div>
			</Modal>
			<Modal show={showViewPhoto} onHide={() => setShowViewPhoto(false)} centered>
				<Modal.Body className="text-center">
					<img
						src={user?.avatar || defaultProfile}
						alt="profile large"
						style={{ maxWidth: "100%", maxHeight: "80vh" }}
					/>
				</Modal.Body>
			</Modal>
		</Fragment>
	  );
};

const mapStateToProps = (state) => ({
  user: state.auth.auth.user
});

const mapDispatchToProps = (dispatch) => ({
  updateProfile: (profileData) => dispatch(updateProfileAction(profileData)),
  fetchCurrentUser: () => dispatch(fetchCurrentUserAction()),
});

export default connect(mapStateToProps, mapDispatchToProps)(AppProfile);
