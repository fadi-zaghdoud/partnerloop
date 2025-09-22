import React, {useState, useEffect} from 'react';
import {Link, useParams, useNavigate, useLocation} from 'react-router-dom';
import {Dropdown, Modal, Button, Nav} from 'react-bootstrap';
import axiosInstance from '../../../services/AxiosInstance';
import swal from "sweetalert";
import ProjectDocuments from './ProjectDocuments';
import FinancialSummaryWidget from './FinancialSummaryWidget';
import MeetingsSection from './MeetingsSection';
import './ProjectDetails.css';

//Images
import  back1 from './../../../images/back1.jpg';
import  pic1 from './../../../images/pic1.jpg';
import  pic2 from './../../../images/pic2.jpg';
import  pic3 from './../../../images/pic3.jpg';
import  small1 from './../../../images/profile/small/pic1.jpg';
import  small2 from './../../../images/profile/small/pic2.jpg';
import  small3 from './../../../images/profile/small/pic3.jpg';
import  small4 from './../../../images/profile/small/pic4.jpg';
import  small5 from './../../../images/profile/small/pic5.jpg';

const ProjectDetails = () =>{
	const [selectBtn, setSelectbBtn] = useState("Newest Comment");
	const [project, setProject] = useState(null);
	const [loading, setLoading] = useState(true);
	const [userRole, setUserRole] = useState(null);
	const [userRoleLoading, setUserRoleLoading] = useState(true);
	const [commentText, setCommentText] = useState('');
	const [comments, setComments] = useState([]);
	const [sendingComment, setSendingComment] = useState(false);
	const [replyText, setReplyText] = useState('');
	const [replyingTo, setReplyingTo] = useState(null);
	const [currentUser, setCurrentUser] = useState(null);
	const [likingComment, setLikingComment] = useState(null);
	const [likingReply, setLikingReply] = useState(null);
	const [showMembersModal, setShowMembersModal] = useState(false);
	const [activeSection, setActiveSection] = useState('details');
	const { projectTitle } = useParams();
	const navigate = useNavigate();
	const location = useLocation();

	// Handle navigation from notifications
	useEffect(() => {
		if (location.state?.activeSection && location.state?.fromNotification) {
			setActiveSection(location.state.activeSection);
		}
	}, [location.state]);

	// Fetch project details
	const fetchProjectDetails = async () => {
		try {
			setLoading(true);
			const decodedTitle = decodeURIComponent(projectTitle);
			const response = await axiosInstance.get(`/projects/title/${encodeURIComponent(decodedTitle)}`);
			setProject(response.data);
		} catch (error) {
			console.error('Error fetching project details:', error);
			swal('Error', 'Failed to load project details', 'error');
			navigate('/projects');
		} finally {
			setLoading(false);
		}
	};

	// Get current user's role
	const getUserRole = async () => {
		try {
			setUserRoleLoading(true);
			const response = await axiosInstance.get('/users/me');
			setUserRole(response.data.data.user.userType);
		} catch (error) {
			console.error('Error fetching user role:', error);
			setUserRole('EXTERNAL');
		} finally {
			setUserRoleLoading(false);
		}
	};

	// Load data on component mount
	useEffect(() => {
		if (projectTitle) {
			fetchProjectDetails();
			getUserRole();
			getCurrentUser();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [projectTitle]);

	// Fetch comments when project is loaded
	useEffect(() => {
		if (project) {
			fetchComments();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [project]);

	// Handle delete project
	const handleDeleteProject = async () => {
		try {
			const result = await swal({
				title: "Are you sure?",
				text: "Once deleted, you will not be able to recover this project!",
				icon: "warning",
				buttons: true,
				dangerMode: true,
			});

			if (result && project) {
				await axiosInstance.delete(`/projects/${project._id}`);
				swal('Success!', 'Project deleted successfully', 'success');
				navigate('/projects');
			}
		} catch (error) {
			console.error('Error deleting project:', error);
			swal('Error', 'Failed to delete project', 'error');
		}
	};

	// Handle edit project
	const handleEditProject = () => {
		navigate(`/projects`);
		// You can implement a way to open the edit modal from here
		// For now, just navigate back to projects page
	};

	// Fetch comments for the project
	const fetchComments = async () => {
		try {
			if (project) {
				const response = await axiosInstance.get(`/projects/${project._id}/comments`);
				setComments(response.data);
			}
		} catch (error) {
			console.error('Error fetching comments:', error);
		}
	};

	// Handle sending a comment
	const handleSendComment = async () => {
		if (!commentText.trim()) {
			swal('Error', 'Please enter a comment', 'error');
			return;
		}

		try {
			setSendingComment(true);
			const response = await axiosInstance.post(`/projects/${project._id}/comments`, {
				content: commentText
			});
			
			// Add the new comment to the list
			setComments(prevComments => [response.data, ...prevComments]);
			setCommentText(''); // Clear the input
			swal('Success!', 'Comment added successfully', 'success');
		} catch (error) {
			console.error('Error sending comment:', error);
			swal('Error', 'Failed to send comment', 'error');
		} finally {
			setSendingComment(false);
		}
	};

	// Handle comment input change
	const handleCommentChange = (e) => {
		setCommentText(e.target.value);
	};

	// Get current user info
	const getCurrentUser = async () => {
		try {
			const response = await axiosInstance.get('/users/me');
			setCurrentUser(response.data.data.user);
		} catch (error) {
			console.error('Error fetching current user:', error);
		}
	};

	// Handle like/unlike comment
	const handleLikeComment = async (commentId) => {
		if (likingComment === commentId) return; // Prevent multiple clicks
		
		try {
			setLikingComment(commentId);
			console.log('Liking comment:', commentId);
			const response = await axiosInstance.post(`/projects/${project._id}/comments/${commentId}/like`);
			console.log('Like response:', response.data);
			
			const updatedComment = response.data.comment;
			console.log('Updated comment likes:', updatedComment.likes);
			console.log('Updated comment likes length:', updatedComment.likes?.length);
			
			// Update the comment in the list
			setComments(prevComments => {
				const newComments = prevComments.map(comment => 
					comment._id === commentId ? updatedComment : comment
				);
				console.log('Updated comments list:', newComments);
				return newComments;
			});
		} catch (error) {
			console.error('Error toggling like:', error);
			console.error('Error response:', error.response?.data);
			swal('Error', `Failed to update like: ${error.response?.data?.error || error.message}`, 'error');
		} finally {
			setLikingComment(null);
		}
	};

	// Handle reply to comment
	const handleReplyToComment = (commentId) => {
		setReplyingTo(commentId);
		setReplyText('');
	};

	// Handle cancel reply
	const handleCancelReply = () => {
		setReplyingTo(null);
		setReplyText('');
	};

	// Handle send reply
	const handleSendReply = async (commentId) => {
		if (!replyText.trim()) {
			swal('Error', 'Please enter a reply', 'error');
			return;
		}

		try {
			const response = await axiosInstance.post(`/projects/${project._id}/comments/${commentId}/reply`, {
				content: replyText
			});
			
			// Update the comment in the list
			setComments(prevComments => 
				prevComments.map(comment => 
					comment._id === commentId ? response.data : comment
				)
			);
			
			setReplyText('');
			setReplyingTo(null);
			swal('Success!', 'Reply added successfully', 'success');
		} catch (error) {
			console.error('Error sending reply:', error);
			swal('Error', 'Failed to send reply', 'error');
		}
	};

	// Handle like/unlike reply
	const handleLikeReply = async (commentId, replyIndex) => {
		const replyKey = `${commentId}-${replyIndex}`;
		if (likingReply === replyKey) return; // Prevent multiple clicks
		
		try {
			setLikingReply(replyKey);
			console.log('Liking reply:', commentId, replyIndex);
			const response = await axiosInstance.post(`/projects/${project._id}/comments/${commentId}/replies/${replyIndex}/like`);
			console.log('Reply like response:', response.data);
			
			const updatedComment = response.data.comment;
			console.log('Updated comment replies:', updatedComment.replies);
			console.log('Updated reply likes:', updatedComment.replies[replyIndex]?.likes);
			console.log('Updated reply likes length:', updatedComment.replies[replyIndex]?.likes?.length);
			
			// Update the comment in the list
			setComments(prevComments => {
				const newComments = prevComments.map(comment => 
					comment._id === commentId ? updatedComment : comment
				);
				console.log('Updated comments list:', newComments);
				return newComments;
			});
		} catch (error) {
			console.error('Error toggling reply like:', error);
			console.error('Error response:', error.response?.data);
			swal('Error', `Failed to update reply like: ${error.response?.data?.error || error.message}`, 'error');
		} finally {
			setLikingReply(null);
		}
	};

	// Check if user has liked a comment
	const hasUserLikedComment = (comment) => {
		if (!currentUser?._id || !comment.likes) return false;
		return comment.likes.some(like => {
			try {
				// Handle both populated user object and user ID
				const likeUserId = like.user ? (like.user._id || like.user).toString() : null;
				const currentUserId = currentUser._id.toString();
				console.log('Checking comment like:', { likeUserId, currentUserId, match: likeUserId === currentUserId });
				return likeUserId === currentUserId;
			} catch (err) {
				console.error('Error checking comment like:', err);
				return false;
			}
		});
	};

	// Check if user has liked a reply
	const hasUserLikedReply = (reply) => {
		if (!currentUser?._id || !reply.likes) return false;
		return reply.likes.some(like => {
			try {
				// Handle both populated user object and user ID
				const likeUserId = like.user ? (like.user._id || like.user).toString() : null;
				const currentUserId = currentUser._id.toString();
				console.log('Checking reply like:', { likeUserId, currentUserId, match: likeUserId === currentUserId });
				return likeUserId === currentUserId;
			} catch (err) {
				console.error('Error checking reply like:', err);
				return false;
			}
		});
	};

	if (loading) {
		return (
			<div className="row">
				<div className="col-12 text-center">
					<p>Loading project details...</p>
				</div>
			</div>
		);
	}

	if (!project) {
		return (
			<div className="row">
				<div className="col-12 text-center">
					<p>Project not found</p>
					<Link to="/projects" className="btn btn-primary">Back to Projects</Link>
				</div>
			</div>
		);
	}

	return(
		<>
			{/* Header with Project Title */}
			<div className="row mb-4">
				<div className="col-12">
					<div className="d-flex justify-content-between align-items-center">
						<div>
							
							<p className="text-muted mb-0">Project Details</p>
						</div>
						{!userRoleLoading && userRole === 'ADMIN' && (
							<div>
								<Link 
									to={`/project-financial/${encodeURIComponent(project.title)}`}
									className="btn btn-success btn-sm me-2"
								>
									<i className="fas fa-chart-line me-1"></i> Financial
								</Link>
								<button onClick={handleEditProject} className="btn btn-primary btn-sm me-2">
									<i className="fas fa-edit me-1"></i> Edit
								</button>
								<button onClick={handleDeleteProject} className="btn btn-danger btn-sm">
									<i className="fas fa-trash me-1"></i> Delete
								</button>
							</div>
						)}
					</div>
				</div>
			</div>

			{/* Section Navigation */}
			<div className="row mb-3">
				<div className="col-12">
					<Nav variant="tabs" className="project-nav-tabs">
						<Nav.Item>
							<Nav.Link
								className={activeSection === 'details' ? 'active' : ''}
								onClick={() => setActiveSection('details')}
							>
								Project Details
							</Nav.Link>
						</Nav.Item>
						<Nav.Item>
							<Nav.Link
								className={activeSection === 'documents' ? 'active' : ''}
								onClick={() => setActiveSection('documents')}
							>
								Documents
							</Nav.Link>
						</Nav.Item>
						<Nav.Item>
							<Nav.Link 
								className={activeSection === 'financial' ? 'active' : ''}
								onClick={() => setActiveSection('financial')}
							>
								<i className="fas fa-chart-line me-2"></i>Financial Management
							</Nav.Link>
						</Nav.Item>
						<Nav.Item>
							<Nav.Link
								className={activeSection === 'meetings' ? 'active' : ''}
								onClick={() => setActiveSection('meetings')}
							>
								Meetings
							</Nav.Link>
						</Nav.Item>
					</Nav>
				</div>
			</div>

			<div className="row">
				<div className="col-xl-12">
					<div className="row">
						<div className="col-xl-12">
							<div className="card overflow-hidden">
								<div className="company-profile">
									<img 
										src={project.projectAvatar || back1} 
										alt={`${project.title} project image`}
										onError={(e) => {
											e.target.src = back1;
											e.target.onerror = null; // Prevent infinite loop
										}}
									/>
								</div>
								<div className="card-body">
									<div className="row border-bottom pb-5">
										<div className="col-xl-8 col-lg-9">
											<div>
												<h4 className="fs-32 font-w700">{project.title}</h4>
												<span className="mb-2 d-block">
													Created on {project.createdAt ? new Date(project.createdAt).toLocaleDateString(undefined, { 
														year: 'numeric', 
														month: 'long', 
														day: 'numeric' 
													}) : 'Unknown date'}
												</span>
												<div className="workload-button">
													<Link to={"#"} className="btn btn-primary btn-rounded">{project.status}<i className="fas fa-caret-down ms-2 scale5"></i></Link>
													<Link to={`/gantt/${project._id}`} className="btn btn-success btn-rounded">
														<i className="fas fa-chart-gantt me-2 scale5"></i>View Gantt
													</Link>

													<Link to={`/kanban/${project._id}`} className="btn btn-success btn-rounded">
														<i className="fas fa-chart-gantt me-2 scale5"></i>View Kanban
													</Link>

													{!userRoleLoading && userRole === 'ADMIN' && (
														<>
															<Link 
																to={`/project-financial/${encodeURIComponent(project.title)}`} 
																className="btn btn-success btn-rounded me-2"
															>
																<i className="fas fa-chart-line me-2"></i>Financial
															</Link>
															<Link to={"#"} className="btn btn-primary light btn-rounded"><i className="fas fa-user-plus scale2 me-3"></i>Invite People</Link>
															<button onClick={handleEditProject} className="btn btn-outline-light btn-rounded">Edit</button>
															<Link to={"#"} className="btn btn-outline-light btn-rounded">Private</Link>
														</>
													)}
													<Link to={"#"} className="btn btn-outline-light btn-rounded"><i className="far fa-envelope scale5 me-3 text-primary"></i>0 Comments</Link>
												</div>
											</div>
										</div>
										<div className="col-xl-4 col-lg-3 info">
											<div className="kanbanimg1">
												<span><i className="fas fa-info-circle me-3"></i>Project Details</span>
												{!userRoleLoading && userRole === 'ADMIN' && (
													<Dropdown className="dropdown ms-3">
														<Dropdown.Toggle as="div" className="btn-link i-false" >
															<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
																<circle cx="12.4999" cy="3.5" r="2.5" fill="#A5A5A5"/>
																<circle cx="12.4999" cy="11.5" r="2.5" fill="#A5A5A5"/>
																<circle cx="12.4999" cy="19.5" r="2.5" fill="#A5A5A5"/>
															</svg>
														</Dropdown.Toggle>
														<Dropdown.Menu className="dropdown-menu dropdown-menu-right">
															<Dropdown.Item onClick={handleDeleteProject} style={{ color: '#dc3545' }}>Delete</Dropdown.Item>
															<Dropdown.Item onClick={handleEditProject} style={{ color: '#000000' }}>Edit</Dropdown.Item>
														</Dropdown.Menu>
													</Dropdown>
												)}
											</div>
											<div className="kanbanimg1">
												<div className="d-flex align-items-center mb-4">
													<i className="fas fa-users text-primary me-2" style={{ fontSize: '18px' }}></i>
													<h5 className="mb-0 font-w600 text-black">Team Members</h5>
								
												</div>
												<ul className="kanbanimg me-3 mb-3" style={{ cursor: 'pointer' }} onClick={() => setShowMembersModal(true)}>
													{project.members && project.members.length > 0 ? (
														project.members.slice(0, 2).map((member, index) => (
															<li key={member._id || index}>
																<img 
																	src={member.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'} 
																	alt={`${member.firstName} ${member.lastName}`} 
																	onError={(e) => {
																		e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
																		e.target.onerror = null; // Prevent infinite loop
																	}}
																/>
															</li>
														))
													) : (
														<li><span className="text-muted">No members</span></li>
													)}
													{project.members && project.members.length > 2 && (
														<li><span>{project.members.length - 2}+</span></li>
													)}
												</ul>
											</div>	
										</div>
										<div className="col-xl-3 mt-4 col-sm-6">
											<div className="d-flex">
												<span><i className="far fa-clock scale5 text-primary mt-2 me-3"></i></span>
												<div>
													<h4 className="fs-18 font-w500 text-black">Due Date</h4>
													<span>{project.endDate ? new Date(project.endDate).toLocaleDateString(undefined, { 
														weekday: 'long', 
														year: 'numeric', 
														month: 'long', 
														day: 'numeric' 
													}) : 'No due date set'}</span>
												</div>
											</div>
										</div>
										<div className="col-xl-3 mt-4 col-sm-6">
											<div className="d-flex">
												<span><i className="fas fa-user scale5 text-primary mt-2 me-3"></i></span>
												<div>
													<h4 className="fs-18 font-w500 text-black">Client</h4>
													<div className="d-flex align-items-center">
														<img 
															src={project.clientId?.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'} 
															alt={`${project.clientId?.firstName || 'Client'} ${project.clientId?.lastName || ''}`}
															className="rounded-circle me-2"
															style={{ width: '30px', height: '30px' }}
															onError={(e) => {
																e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
																e.target.onerror = null; // Prevent infinite loop
															}}
														/>
														<span>{project.clientId?.firstName ? `${project.clientId.firstName} ${project.clientId.lastName || ''}` : project.client || 'Unknown Client'}</span>
													</div>
												</div>
											</div>
										</div>
										<div className="col-xl-6 mt-4 col-sm-12">
											<div className="mb-3">
												<span className="fs-18 font-w500">Project Status: {project.status}</span>
											</div>
											<div className="progress default-progress1">
												<div className="progress-bar progress-animated" style={{
													width: project.status === 'COMPLETED' ? "100%" : 
														   project.status === 'ON_HOLD' ? "50%" : 
														   project.status === 'CANCELLED' ? "0%" : "75%", 
													height:"14px"
												}} >
													<span className="sr-only">
														{project.status === 'COMPLETED' ? "100% Complete" : 
														 project.status === 'ON_HOLD' ? "50% Complete" : 
														 project.status === 'CANCELLED' ? "0% Complete" : "75% Complete"}
													</span>
												</div>
											</div>
											
										</div>
									</div>

									{/* Toggle between project details, documents, and meetings */}
									{activeSection === 'details' ? (
										<>
											<div className="project-description">
												<span className="fs-18 font-w500 mb-3 d-block">PROJECT DESCRIPTION</span>
												{project.description ? (
													<p className="fs-18 font-w500">
														{project.description}
													</p>
												) : (
													<p className="fs-18 font-w500 text-muted">
														No description provided for this project.
													</p>
												)}
											</div>
											<div className="message1">
												<textarea
													className="form-control"
													id="exampleFormControlTextarea1"
													rows="4"
													placeholder="Type comment here..."
													value={commentText}
													onChange={handleCommentChange}
													disabled={sendingComment}
												></textarea>
												<div className="msg-button">
													<i className="fas fa-smile me-3 "></i>
													<i className="fas fa-paperclip me-3"></i>
													<button
														onClick={handleSendComment}
														disabled={sendingComment || !commentText.trim()}
														className="btn btn-primary"
													>
														<i className="fas fa-paper-plane me-2 text-white fs-18 btn-rounded"></i>
														{sendingComment ? 'SENDING...' : 'SEND'}
													</button>
												</div>
											</div>
											<div className="comments">
												<div className="d-flex justify-content-between align-items-center">
													<span className="text-uppercase fs-18 font-w500">Comments ({comments.length})</span>
													<Dropdown>
														<Dropdown.Toggle as="div" className="dashboard-select btn-blog i-false">{selectBtn}
															<i className="fas fa-angle-down ms-2"></i>
														</Dropdown.Toggle>
														<Dropdown.Menu>
															<Dropdown.Item onClick={()=>setSelectbBtn("Oldest Comment")}>
																Oldest Comment
															</Dropdown.Item>
															<Dropdown.Item onClick={()=>setSelectbBtn("Newest Comment")}>
																Newest Comment
															</Dropdown.Item>
														</Dropdown.Menu>
													</Dropdown>
												</div>
											</div>
											{comments.length === 0 ? (
												<div className="text-center py-4">
													<p className="text-muted">No comments yet. Be the first to comment!</p>
												</div>
											) : (
												comments.map((comment, index) => (
													<div key={comment._id || index} className="user-comment row border-bottom pb-3 align-items-center">
														<div className="col-lg-9">
															<div className="d-flex align-items-start">
																<img
																	src={comment.author?.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
																	alt={`${comment.author?.firstName || 'User'} ${comment.author?.lastName || ''}`}
																	onError={(e) => {
																		e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
																		e.target.onerror = null; // Prevent infinite loop
																	}}
																/>
																<div className="ms-3 w-100">
																	<h4 className="fs-18 font-w600">
																		{comment.author?.firstName ? `${comment.author.firstName} ${comment.author.lastName || ''}` : 'Anonymous User'}
																	</h4>
																	<span className="fs-16">{comment.content}</span>
																	<div className="mt-2">
																		<small className="text-muted">
																			{comment.createdAt ? new Date(comment.createdAt).toLocaleString() : 'Just now'}
																		</small>
																	</div>

																	{/* Reply Section */}
																	{comment.replies && comment.replies.length > 0 && (
																		<div className="mt-3">
																			{comment.replies.map((reply, replyIndex) => (
																				<div key={replyIndex} className="reply-item ms-4 mt-2 p-2 bg-light rounded">
																					<div className="d-flex align-items-start">
																						<img
																							src={reply.author?.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
																							alt={`${reply.author?.firstName || 'User'} ${reply.author?.lastName || ''}`}
																							className="rounded-circle"
																							style={{ width: '30px', height: '30px' }}
																							onError={(e) => {
																								e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
																								e.target.onerror = null; // Prevent infinite loop
																							}}
																						/>
																						<div className="ms-2 flex-grow-1">
																							<div className="d-flex justify-content-between align-items-start">
																								<div>
																									<h6 className="fs-14 font-w600 mb-1">
																										{reply.author?.firstName ? `${reply.author.firstName} ${reply.author.lastName || ''}` : 'Anonymous User'}
																									</h6>
																									<span className="fs-14">{reply.content}</span>
																									<div className="mt-1">
																										<small className="text-muted">
																											{reply.createdAt ? new Date(reply.createdAt).toLocaleString() : 'Just now'}
																										</small>
																									</div>
																								</div>
																																						<button
																	onClick={() => handleLikeReply(comment._id, replyIndex)}
																	className={`btn btn-sm ${hasUserLikedReply(reply) ? 'btn-primary' : 'btn-outline-primary'}`}
																	style={{ fontSize: '12px' }}
																	disabled={likingReply === `${comment._id}-${replyIndex}`}
																>
																	<i className={`${hasUserLikedReply(reply) ? 'fas' : 'far'} fa-thumbs-up me-1`}></i>
																	{reply.likes?.length || 0}
																</button>
																							</div>
																						</div>
																					</div>
																				</div>
																			))}
																		</div>
																	)}

																	{/* Reply Input */}
																	{replyingTo === comment._id && (
																		<div className="mt-3 ms-4">
																			<div className="d-flex align-items-start">
																				<img
																					src={currentUser?.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'}
																					alt={`${currentUser?.firstName || 'You'} ${currentUser?.lastName || ''}`}
																					className="rounded-circle"
																					style={{ width: '30px', height: '30px' }}
																					onError={(e) => {
																						e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
																						e.target.onerror = null; // Prevent infinite loop
																					}}
																				/>
																				<div className="ms-2 flex-grow-1">
																					<textarea
																						className="form-control form-control-sm"
																						rows="2"
																						placeholder="Write a reply..."
																						value={replyText}
																						onChange={(e) => setReplyText(e.target.value)}
																					></textarea>
																					<div className="mt-2">
																						<button
																							onClick={() => handleSendReply(comment._id)}
																							className="btn btn-primary btn-sm me-2"
																							disabled={!replyText.trim()}
																						>
																							Reply
																						</button>
																						<button
																							onClick={handleCancelReply}
																							className="btn btn-outline-secondary btn-sm"
																						>
																							Cancel
																						</button>
																					</div>
																				</div>
																			</div>
																		</div>
																	)}
																</div>
															</div>
														</div>
														<div className="col-lg-3 d-flex justify-content-end">
															<div className="like-reply">
																<button
																	onClick={() => handleLikeComment(comment._id)}
																	className={`btn btn-sm ${hasUserLikedComment(comment) ? 'btn-primary' : 'btn-outline-primary'} me-2`}
																	disabled={likingComment === comment._id}
																>
																	<i className={`${hasUserLikedComment(comment) ? 'fas' : 'far'} fa-thumbs-up me-1`}></i>
																	{comment.likes?.length || 0}
																</button>
																<button
																	onClick={() => handleReplyToComment(comment._id)}
																	className="btn btn-outline-secondary btn-sm"
																>
																	<i className="fas fa-reply-all me-1"></i>
																	Reply
																</button>
															</div>
														</div>
													</div>
												))
											)}
										</>
									) : activeSection === 'documents' ? (
										<div className="mt-4">
											<ProjectDocuments project={project} currentUser={currentUser} />
										</div>
									) : activeSection === 'financial' ? (
										<div className="mt-4">
											<div className="row">
												<div className="col-12">
													<FinancialSummaryWidget 
														projectId={project._id} 
														projectTitle={project.title} 
													/>
												</div>
											</div>
											<div className="row mt-3">
												<div className="col-12 text-center">
													<Link 
														to={`/project-financial/${encodeURIComponent(project.title)}`}
														className="btn btn-primary btn-lg"
													>
														<i className="fas fa-chart-line me-2"></i>
														Open Full Financial Dashboard
													</Link>
												</div>
											</div>
										</div>
									) : activeSection === 'meetings' ? (
										<div className="mt-4">
											<MeetingsSection project={project} currentUser={currentUser} />
										</div>
									) : null}
								</div>
							</div>
						</div>
					</div>
				
				</div>
			</div>

			{/* Members Modal */}
			<Modal show={showMembersModal} onHide={() => setShowMembersModal(false)} size="lg">
				<Modal.Header closeButton>
					<Modal.Title>Project Members</Modal.Title>
				</Modal.Header>
				<Modal.Body>
					{project.members && project.members.length > 0 ? (
						<div className="row">
							{project.members.map((member, index) => (
								<div key={member._id || index} className="col-md-6 mb-3">
									<div className="d-flex align-items-center p-3 border rounded">
										<img 
											src={member.avatar || 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png'} 
											alt={`${member.firstName} ${member.lastName}`}
											className="rounded-circle me-3"
											style={{ width: '50px', height: '50px' }}
											onError={(e) => {
												e.target.src = 'https://res.cloudinary.com/dkkfaszir/image/upload/v1752533089/d_avatar_jr05yx.png';
												e.target.onerror = null; // Prevent infinite loop
											}}
										/>
										<div>
											<h6 className="mb-1">{member.firstName} {member.lastName}</h6>
											<small className="text-muted">{member.email}</small>
										</div>
									</div>
								</div>
							))}
						</div>
					) : (
						<div className="text-center py-4">
							<p className="text-muted">No members assigned to this project.</p>
						</div>
					)}
				</Modal.Body>
				<Modal.Footer>
					<Button variant="secondary" onClick={() => setShowMembersModal(false)}>
						Close
					</Button>
				</Modal.Footer>
			</Modal>
		</>
	)
}
export default ProjectDetails;
